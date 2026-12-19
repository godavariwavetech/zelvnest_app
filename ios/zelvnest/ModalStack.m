// Makes every React Native <Modal> open and close reliably on iOS.
//
// React Native presents each Modal from the screen that contains it. iOS allows
// one presentation per screen, so a Modal opened next to another one was ignored
// without an error. Closing a Modal that had another one on top closed only the
// top one and left an empty page behind.
//
// Here all open Modals form one stack, in the order they were opened, as on
// Android. Opening or closing one updates the stack one animation at a time.
// React Native has two methods for showing and hiding a Modal's screen; this
// file replaces them.
//
// A full-screen Modal also made iOS take the page behind it off the screen, and
// React Native does not open a Modal from a page that is off the screen. Such
// Modals are now shown over the page, which looks the same.

#import <UIKit/UIKit.h>
#import <objc/runtime.h>

@interface ZVModal : NSObject
@property (nonatomic, strong) UIViewController *screen;
// The Modal's screen that contains this one, if any.
@property (nonatomic, weak) UIViewController *parent;
@property (nonatomic, assign) BOOL animated;
@property (nonatomic, copy) void (^onShown)(void);
@end
@implementation ZVModal
@end

@interface ZVModalStack : NSObject
@end

@implementation ZVModalStack {
  NSMutableArray<ZVModal *> *_open; // should be on screen, bottom to top
  NSMutableArray *_onClosed;        // callbacks waiting for the running dismissal
  __weak UIWindow *_window;
  BOOL _animateClose;
  BOOL _scheduled;
  BOOL _busy;
  NSUInteger _step;
}

+ (instancetype)shared
{
  static ZVModalStack *stack;
  static dispatch_once_t once;
  dispatch_once(&once, ^{ stack = [ZVModalStack new]; });
  return stack;
}

- (instancetype)init
{
  if (self = [super init]) {
    _open = [NSMutableArray new];
    _onClosed = [NSMutableArray new];
  }
  return self;
}

- (ZVModal *)find:(UIViewController *)screen
{
  for (ZVModal *modal in _open) {
    if (modal.screen == screen) return modal;
  }
  return nil;
}

- (void)show:(UIViewController *)screen from:(UIView *)host animated:(BOOL)animated completion:(void (^)(void))completion
{
  if (host.window) _window = host.window;
  ZVModal *old = [self find:screen];
  if (old) [_open removeObject:old];

  ZVModal *modal = [ZVModal new];
  modal.screen = screen;
  modal.animated = animated;
  modal.onShown = completion;
  for (UIResponder *r = host.nextResponder; r; r = r.nextResponder) {
    if ([r isKindOfClass:UIViewController.class] && [self find:(UIViewController *)r]) {
      modal.parent = (UIViewController *)r;
      break;
    }
  }
  [_open addObject:modal];
  [self schedule:0];
}

- (void)hide:(UIViewController *)screen animated:(BOOL)animated completion:(void (^)(void))completion
{
  ZVModal *modal = [self find:screen];
  if (modal) [_open removeObject:modal];
  _animateClose = animated;
  if (completion) [_onClosed addObject:[completion copy]];
  [self schedule:0];
}

// Waiting for the next turn lets all changes of one render arrive first.
- (void)schedule:(NSTimeInterval)delay
{
  if (_scheduled) return;
  _scheduled = YES;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    self->_scheduled = NO;
    [self update];
  });
}

// Open Modals whose containing Modals are all still open.
- (NSArray<ZVModal *> *)wanted
{
  NSMutableArray<ZVModal *> *wanted = [NSMutableArray new];
  NSMutableSet<UIViewController *> *screens = [NSMutableSet new];
  for (ZVModal *modal in _open) {
    BOOL parentGone = modal.parent && ![screens containsObject:modal.parent];
    if (parentGone) continue;
    [wanted addObject:modal];
    [screens addObject:modal.screen];
  }
  return wanted;
}

- (void)begin
{
  _busy = YES;
  NSUInteger step = ++_step;
  // UIKit skips the completion block in rare cases; do not stay blocked.
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 2 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{ [self end:step]; });
}

- (void)end:(NSUInteger)step
{
  if (!_busy || step != _step) return;
  _busy = NO;
  [self schedule:0];
}

- (void)reportClosed
{
  NSArray *callbacks = [_onClosed copy];
  [_onClosed removeAllObjects];
  for (void (^callback)(void) in callbacks) callback();
}

- (void)update
{
  if (_busy) return;
  NSArray<ZVModal *> *wanted = [self wanted];

  UIViewController *top = _window.rootViewController;
  if (!top) {
    [self reportClosed];
    return;
  }

  // Walk up what is on screen for as long as it matches.
  NSUInteger matched = 0;
  while (top.presentedViewController) {
    UIViewController *next = top.presentedViewController;
    if (next.isBeingDismissed || next.isBeingPresented) {
      [self schedule:0.05];
      return;
    }
    if (matched < wanted.count && next == wanted[matched].screen) {
      matched++;
      top = next;
      continue;
    }
    if (![next isKindOfClass:NSClassFromString(@"RCTFabricModalHostViewController")]) {
      // A system screen, such as the share sheet: leave it, and wait for it to
      // close when a Modal has to open or close underneath it.
      if (matched < wanted.count || _onClosed.count) [self schedule:0.3];
      return;
    }
    // Closes this screen and everything above it.
    [self begin];
    NSUInteger step = _step;
    [top dismissViewControllerAnimated:_animateClose completion:^{
      [self reportClosed];
      [self end:step];
    }];
    return;
  }

  [self reportClosed];
  if (matched >= wanted.count) return;

  ZVModal *modal = wanted[matched];
  [self begin];
  NSUInteger step = _step;
  // A Modal that was already shown comes back without a second animation.
  BOOL animated = modal.animated && modal.onShown;
  [top presentViewController:modal.screen animated:animated completion:^{
    void (^onShown)(void) = modal.onShown;
    modal.onShown = nil;
    if (onShown) onShown();
    [self end:step];
  }];
}

@end

@interface ZVModalStackInstaller : NSObject
@end

@implementation ZVModalStackInstaller

+ (void)load
{
  // After launch, when React Native's frameworks are loaded.
  [NSNotificationCenter.defaultCenter addObserverForName:UIApplicationDidFinishLaunchingNotification
                                                  object:nil
                                                   queue:nil
                                              usingBlock:^(NSNotification *note) { [self install]; }];
}

+ (void)install
{
  Class host = NSClassFromString(@"RCTModalHostViewComponentView");
  Method show = class_getInstanceMethod(host, @selector(presentViewController:animated:completion:));
  Method hide = class_getInstanceMethod(host, NSSelectorFromString(@"dismissViewController:animated:completion:"));
  if (!show || !hide) {
    NSLog(@"[ModalStack] React Native's Modal has changed; its own behaviour is used.");
    return;
  }
  method_setImplementation(show, imp_implementationWithBlock(^(UIView *view, UIViewController *screen, BOOL animated, void (^completion)(void)) {
    [ZVModalStack.shared show:screen from:view animated:animated completion:completion];
  }));
  method_setImplementation(hide, imp_implementationWithBlock(^(UIView *view, UIViewController *screen, BOOL animated, void (^completion)(void)) {
    [ZVModalStack.shared hide:screen animated:animated completion:completion];
  }));
  Class screen = NSClassFromString(@"RCTFabricModalHostViewController");
  SEL setStyle = @selector(setModalPresentationStyle:);
  Method original = class_getInstanceMethod(screen, setStyle);
  if (original) {
    void (*setOriginal)(id, SEL, UIModalPresentationStyle) = (void *)method_getImplementation(original);
    // Adds the method to React Native's class only; UIViewController is untouched.
    class_replaceMethod(screen, setStyle, imp_implementationWithBlock(^(UIViewController *modal, UIModalPresentationStyle style) {
      setOriginal(modal, setStyle, style == UIModalPresentationFullScreen ? UIModalPresentationOverFullScreen : style);
    }), method_getTypeEncoding(original));
  }
  NSLog(@"[ModalStack] installed");
}

@end
