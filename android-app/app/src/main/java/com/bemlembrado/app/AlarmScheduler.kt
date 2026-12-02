package com.bemlembrado.app

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import java.text.SimpleDateFormat
import java.util.Locale

object AlarmScheduler {

    private const val PREFS = "BemLembradoPrefs"
    private const val KEY_ALARMS_JSON = "alarms_json"
    private const val KEY_SCHEDULED_IDS = "scheduled_alarm_ids"

    fun syncFromJson(context: Context, jsonStr: String) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val oldIds = prefs.getStringSet(KEY_SCHEDULED_IDS, emptySet()) ?: emptySet()
        for (idStr in oldIds) {
            idStr.toIntOrNull()?.let { cancelAlarm(context, it) }
        }

        prefs.edit().putString(KEY_ALARMS_JSON, jsonStr).apply()
        scheduleFromSaved(context, jsonStr)
    }

    fun rescheduleSaved(context: Context) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val saved = prefs.getString(KEY_ALARMS_JSON, "[]") ?: "[]"
        scheduleFromSaved(context, saved)
    }

    private fun scheduleFromSaved(context: Context, jsonStr: String) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val newIds = mutableSetOf<String>()

        try {
            val arr = JSONArray(jsonStr)
            val now = System.currentTimeMillis()
            val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US)

            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val id = obj.optInt("id", -1)
                if (id <= 0) continue

                val iso = obj.optString("data_hora_alvo", "")
                if (iso.length < 16 || iso == "null") continue
                val normalizedIso = if (iso.length == 16) "$iso:00" else iso.substring(0, 19)

                val targetMs = try {
                    fmt.parse(normalizedIso)?.time ?: continue
                } catch (_: Exception) {
                    continue
                }

                // Ignora lembretes já expirados há mais de 30 minutos
                if (targetMs < now - 30 * 60 * 1000L) continue
                val triggerAt = if (targetMs <= now) now + 3000L else targetMs

                val titulo = obj.optString("titulo", "Lembrete")
                val categoria = obj.optString("categoria", "tarefa")
                val notifType = obj.optString("tipo_notificacao", "padrao")
                val maxAttempts = obj.optInt("repeticoes_alarme", 5).coerceIn(1, 10)
                val intervalMin = obj.optInt("intervalo_repeticao_min", 2).coerceIn(1, 30)

                val intent = Intent(context, AlarmReceiver::class.java).apply {
                    action = AlarmReceiver.ACTION_FIRE_ALARM
                    putExtra("item_id", id)
                    putExtra("titulo", titulo)
                    putExtra("categoria", categoria)
                    putExtra("tipo_notificacao", notifType)
                    putExtra("attempt", 1)
                    putExtra("max_attempts", maxAttempts)
                    putExtra("interval_min", intervalMin)
                }

                val pending = PendingIntent.getBroadcast(
                    context,
                    id,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )

                scheduleExactSafe(context, alarmManager, triggerAt, pending)
                newIds.add(id.toString())
            }
        } catch (_: Exception) {
        }

        prefs.edit().putStringSet(KEY_SCHEDULED_IDS, newIds).apply()
    }

    fun scheduleSnooze(
        context: Context,
        itemId: Int,
        titulo: String,
        categoria: String,
        notifType: String,
        nextAttempt: Int,
        maxAttempts: Int,
        intervalMin: Int
    ) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val triggerAt = System.currentTimeMillis() + intervalMin * 60_000L
        val intent = Intent(context, AlarmReceiver::class.java).apply {
            action = AlarmReceiver.ACTION_FIRE_ALARM
            putExtra("item_id", itemId)
            putExtra("titulo", titulo)
            putExtra("categoria", categoria)
            putExtra("tipo_notificacao", notifType)
            putExtra("attempt", nextAttempt)
            putExtra("max_attempts", maxAttempts)
            putExtra("interval_min", intervalMin)
        }
        val pending = PendingIntent.getBroadcast(
            context,
            itemId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        scheduleExactSafe(context, alarmManager, triggerAt, pending)
    }

    fun cancelAlarm(context: Context, itemId: Int) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val intent = Intent(context, AlarmReceiver::class.java).apply {
            action = AlarmReceiver.ACTION_FIRE_ALARM
        }
        val pending = PendingIntent.getBroadcast(
            context,
            itemId,
            intent,
            PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
        )
        if (pending != null) {
            alarmManager.cancel(pending)
            pending.cancel()
        }
    }

    private fun scheduleExactSafe(
        context: Context,
        alarmManager: AlarmManager,
        triggerAt: Long,
        pending: PendingIntent
    ) {
        try {
            val canExact = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                alarmManager.canScheduleExactAlarms()
            } else {
                true
            }
            if (canExact) {
                val showIntent = PendingIntent.getActivity(
                    context,
                    0,
                    Intent(context, MainActivity::class.java),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                alarmManager.setAlarmClock(
                    AlarmManager.AlarmClockInfo(triggerAt, showIntent),
                    pending
                )
            } else {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pending)
            }
        } catch (_: SecurityException) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pending)
        }
    }
}
