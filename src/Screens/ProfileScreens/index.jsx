import MyAccount from './MyAccount';
import MySubscription from './MySubscription';
import Address from './Address';
import Wishlist from './Wishlist';
import Notifications from './Notifications';
import HelpSupport from './HelpSupport';
import AboutUs from './AboutUs';
import TermsConditions from './TermsConditions';
import PrivacyPolicy from './PrivacyPolicy';
import Settings from './Settings';

// Maps a Profile menu key (see Profile.jsx MENU) to its screen component.
const PROFILE_SCREENS = {
  account: MyAccount,
  subscription: MySubscription,
  address: Address,
  wishlist: Wishlist,
  notifications: Notifications,
  help: HelpSupport,
  about: AboutUs,
  terms: TermsConditions,
  privacy: PrivacyPolicy,
  settings: Settings,
};

export default PROFILE_SCREENS;
