package com.henryarmando.exerciser.backupfiles

import android.app.Activity
import android.content.ContentProviderClient
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.FileOutputStream
import java.io.IOException

/**
 * Saves and opens a file wherever the user chooses, through Android's own screens for that. They give
 * access to that one file, so the app needs no permission. Nothing about the file is ever logged.
 */
class BackupFilesModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val resolver
    get() = context.contentResolver
  private val notes
    get() = context.getSharedPreferences("backup-files", Context.MODE_PRIVATE)

  /** Waits for the user to choose a file. Completed with null if they go back instead. */
  @Volatile private var choice: CompletableDeferred<Uri?>? = null
  @Volatile private var isSaving = false

  override fun definition() = ModuleDefinition {
    Name("BackupFiles")

    AsyncFunction("save") Coroutine { name: String, text: String -> save(name, text) }

    AsyncFunction("open") Coroutine { -> open() }

    /** Whether Android ended the app before the last file was written. Says so only once. */
    Function("wasSaveCutOff") {
      val wasCutOff = !isSaving && notes.getBoolean(SAVING, false)
      if (wasCutOff) noteSaving(false)
      wasCutOff
    }

    OnActivityResult { _, (requestCode, resultCode, data) ->
      if (requestCode == CHOOSE) choice?.complete(if (resultCode == Activity.RESULT_OK) data?.data else null)
    }
  }

  private suspend fun save(name: String, text: String): String {
    val bytes = text.toByteArray()
    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
      .addCategory(Intent.CATEGORY_OPENABLE)
      .setType("application/json")
      .putExtra(Intent.EXTRA_TITLE, name)
    isSaving = true
    noteSaving(true)
    try {
      val file = choose(intent) ?: return "cancelled"
      return withContext(Dispatchers.IO) { write(file, bytes) }
    } finally {
      isSaving = false
      noteSaving(false)
    }
  }

  private suspend fun open(): Map<String, String?> {
    // Any type, because a file sent to another phone can arrive there as another one
    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
    val file = choose(intent) ?: return mapOf("state" to "cancelled", "text" to null)
    return withContext(Dispatchers.IO) {
      try {
        val bytes = read(file, LARGEST)
        if (bytes.size > LARGEST) {
          mapOf("state" to "tooLarge", "text" to null)
        } else {
          mapOf("state" to "opened", "text" to String(bytes, Charsets.UTF_8))
        }
      } catch (_: OutOfMemoryError) {
        mapOf("state" to "tooLarge", "text" to null)
      } catch (_: Exception) { // Whatever another app's files throw
        mapOf("state" to "failed", "text" to null)
      }
    }
  }

  private suspend fun choose(intent: Intent): Uri? {
    val mine = CompletableDeferred<Uri?>()
    choice?.complete(null)
    choice = mine
    try {
      withContext(Dispatchers.Main) { appContext.throwingActivity.startActivityForResult(intent, CHOOSE) }
      return mine.await()
    } finally {
      if (choice === mine) choice = null
    }
  }

  private suspend fun write(file: Uri, bytes: ByteArray): String {
    var hasBegun = false
    try {
      withProvider(file) { provider ->
        openToWrite(provider, file).use {
          hasBegun = true
          FileOutputStream(it.fileDescriptor).write(bytes)
          flushToStorage(it)
        }
      }
    } catch (error: Exception) {
      // Half a file is worth nothing. One the user chose to replace, but that never opened, is.
      if (hasBegun || isEmpty(file)) delete(file)
      return if (isFull(error)) "noSpace" else "failed"
    }
    return if (holds(file, bytes)) "saved" else "unsure"
  }

  /**
   * The app that keeps the file, for as long as `use` takes. On a full phone Android's own Downloads can
   * crash, and with the usual connection to it Android would end this app too.
   */
  private fun <T> withProvider(file: Uri, use: (ContentProviderClient) -> T): T {
    val provider = resolver.acquireUnstableContentProviderClient(file) ?: throw IOException("Nothing keeps this file")
    try {
      return use(provider)
    } finally {
      provider.close()
    }
  }

  /** Empties the file first, in case the user chose one to replace. Not every app knows how to do that. */
  private fun openToWrite(provider: ContentProviderClient, file: Uri): ParcelFileDescriptor {
    val opened = try {
      provider.openFile(file, "wt")
    } catch (_: Exception) {
      provider.openFile(file, "w") // If anything is left of an older file, `holds` notices
    }
    return opened ?: throw IOException("The file can't be opened")
  }

  /** Until this is done, running out of space may not have been noticed yet. */
  private fun flushToStorage(file: ParcelFileDescriptor) {
    try {
      Os.fsync(file.fileDescriptor)
    } catch (error: ErrnoException) {
      // Not a file but a pipe to another app, which has nothing to flush
      if (error.errno != OsConstants.EINVAL && error.errno != OsConstants.ENOTSUP) throw error
    }
  }

  /**
   * Reads the file back, because an app that keeps files elsewhere can fail after taking everything.
   * Such an app may also need a moment before it can give the file back.
   */
  private suspend fun holds(file: Uri, bytes: ByteArray): Boolean {
    repeat(5) { attempt ->
      if (attempt > 0) delay(1000)
      try {
        if (read(file, bytes.size).contentEquals(bytes)) return true
      } catch (_: Exception) {
        // Not ready, or not readable at all
      }
    }
    return false
  }

  /** Stops soon after `most` bytes, so that a huge file is noticed without reading all of it. */
  private fun read(file: Uri, most: Int): ByteArray {
    val input = resolver.openInputStream(file) ?: throw IOException("The file can't be opened")
    return input.use {
      val all = ByteArrayOutputStream()
      val some = ByteArray(64 * 1024)
      while (all.size() <= most) {
        val count = it.read(some)
        if (count < 0) break
        all.write(some, 0, count)
      }
      all.toByteArray()
    }
  }

  private fun isEmpty(file: Uri) = try {
    read(file, 0).isEmpty()
  } catch (_: Exception) {
    false
  }

  /** Empties the file first, because on a full phone Android needs some room even to delete one. */
  private suspend fun delete(file: Uri) {
    try {
      withProvider(file) { openToWrite(it, file).close() }
    } catch (_: Exception) {
      // Then deleting it may still work
    }
    repeat(3) { attempt ->
      if (attempt > 0) delay(500)
      try {
        // What DocumentsContract.deleteDocument does, which only knows the usual connection
        withProvider(file) { it.call("android:deleteDocument", null, Bundle().apply { putParcelable("uri", file) }) }
        return
      } catch (_: Exception) {
        // Not every app lets files be deleted. What is left can't be restored by mistake: it is incomplete.
      }
    }
  }

  private fun isFull(error: Throwable) = generateSequence(error) { it.cause }.any {
    it is ErrnoException && (it.errno == OsConstants.ENOSPC || it.errno == OsConstants.EDQUOT)
  }

  /** At once, because Android may end the app while the user is choosing. */
  private fun noteSaving(isSaving: Boolean) {
    notes.edit().putBoolean(SAVING, isSaving).commit()
  }

  private companion object {
    const val CHOOSE = 4619
    const val SAVING = "saving"
    /** Decades of daily Workouts are smaller than this. */
    const val LARGEST = 48 * 1024 * 1024
  }
}
