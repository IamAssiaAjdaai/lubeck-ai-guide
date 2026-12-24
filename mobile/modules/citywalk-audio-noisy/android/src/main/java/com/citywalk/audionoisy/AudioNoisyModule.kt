package com.citywalk.audionoisy

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Reports when Android is about to switch from headphones to the speaker (#498).
 * expo-audio handles this on iOS only. Needs no permission and reads nothing.
 */
class AudioNoisyModule : Module() {
  private var receiver: BroadcastReceiver? = null

  override fun definition() = ModuleDefinition {
    Name("CitywalkAudioNoisy")
    Events("onAudioBecomingNoisy")
    OnStartObserving { start() }
    OnStopObserving { stop() }
    OnDestroy { stop() }
  }

  @Synchronized
  private fun start() {
    val context = appContext.reactContext?.applicationContext ?: return
    if (receiver != null) return
    val next = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY) sendEvent("onAudioBecomingNoisy")
      }
    }
    ContextCompat.registerReceiver(
      context,
      next,
      IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY),
      ContextCompat.RECEIVER_NOT_EXPORTED
    )
    receiver = next
  }

  @Synchronized
  private fun stop() {
    val current = receiver ?: return
    receiver = null
    runCatching { appContext.reactContext?.applicationContext?.unregisterReceiver(current) }
  }
}
