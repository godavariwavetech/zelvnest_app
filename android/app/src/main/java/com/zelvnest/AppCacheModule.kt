package com.zelvnest

import com.facebook.drawee.backends.pipeline.Fresco
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.io.IOException
import java.util.concurrent.Executors

/**
 * Settings -> Clear Cache.
 *
 * Works from a fixed list inside the app's cache directories and never touches anything else:
 *   image_cache/  images downloaded by <Image> (Fresco)
 *   http-cache/   network responses (OkHttp)
 *   loose temporary files left at the top of the cache directory
 *
 * Login, cart, wishlist, address and language are in AsyncStorage (databases/), outside the cache
 * directories. The cache directory itself is not wiped: it also holds AsyncStorage's lock file and
 * files Google Maps keeps open.
 */
class AppCacheModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

  private val executor = Executors.newSingleThreadExecutor()

  override fun getName() = "AppCache"

  override fun invalidate() {
    executor.shutdown()
    super.invalidate()
  }

  /** Bytes that clear() would free. */
  @ReactMethod
  fun getSize(promise: Promise) = run(promise) { clearableFiles().sumOf { it.length() }.toDouble() }

  /** Clears the cache and resolves with the bytes freed; rejects if files could not be removed. */
  @ReactMethod
  fun clear(promise: Promise) =
      run(promise) {
        val before = clearableFiles().sumOf { it.length() }

        // Through Fresco, so its memory cache and disk index stay correct. The disk part runs on
        // Fresco's own thread, so wait for it to finish.
        if (Fresco.hasBeenInitialized()) Fresco.getImagePipeline().clearCaches()
        val deadline = System.currentTimeMillis() + IMAGE_CLEAR_TIMEOUT_MS
        while (imageFiles().isNotEmpty() && System.currentTimeMillis() < deadline) Thread.sleep(50)

        (httpFiles() + tempFiles()).forEach { it.delete() }

        val left = clearableFiles()
        // New images/responses may be cached again meanwhile; only a cache that did not shrink failed.
        val after = left.sumOf { it.length() }
        if (left.isNotEmpty() && after >= before) throw IOException("${left.size} cache files remain")
        (before - after).toDouble()
      }

  private fun run(promise: Promise, work: () -> Double) {
    executor.execute {
      try {
        promise.resolve(work())
      } catch (e: Exception) {
        promise.reject("CACHE_ERROR", e.message, e)
      }
    }
  }

  private fun clearableFiles() = imageFiles() + httpFiles() + tempFiles()

  private fun imageFiles() =
      File(context.cacheDir, "image_cache").walkTopDown().filter { it.isFile }.toList()

  // Entry files only. OkHttp treats a missing entry as "not cached", while its open journal must stay.
  private fun httpFiles() =
      File(context.cacheDir, "http-cache").listFiles { f -> f.isFile && !f.name.startsWith("journal") }
          .orEmpty()
          .toList()

  private fun tempFiles() =
      listOfNotNull(context.cacheDir, context.externalCacheDir).flatMap { dir ->
        dir.listFiles { f -> f.isFile && f.extension.lowercase() in TEMP_EXTENSIONS }.orEmpty().toList()
      }

  private companion object {
    const val IMAGE_CLEAR_TIMEOUT_MS = 8000L
    val TEMP_EXTENSIONS = setOf("tmp", "temp", "jpg", "jpeg", "png", "webp", "pdf")
  }
}
