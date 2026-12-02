package com.bemlembrado.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class AlarmReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_FIRE_ALARM = "com.bemlembrado.app.ACTION_FIRE_ALARM"
        const val ACTION_CONFIRM_TAKEN = "com.bemlembrado.app.ACTION_CONFIRM_TAKEN"
        private const val CHANNEL_ID = "bemlembrado_alarms_v1"
        private val executor = Executors.newSingleThreadExecutor()
    }

    override fun onReceive(context: Context, intent: Intent) {
        val itemId = intent.getIntExtra("item_id", -1)
        if (itemId <= 0) return

        if (intent.action == ACTION_CONFIRM_TAKEN) {
            AlarmScheduler.cancelAlarm(context, itemId)
            val notifMgr = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            notifMgr?.cancel(itemId)

            val pendingResult = goAsync()
            executor.execute {
                try {
                    val conn = URL("https://bem-lembrado.onrender.com/api/items/$itemId/status").openConnection() as HttpURLConnection
                    conn.requestMethod = "POST"
                    conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    conn.doOutput = true
                    conn.connectTimeout = 15000
                    conn.readTimeout = 15000
                    val body = """{"status":"concluido","confirmado_tomado":true}"""
                    conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                    conn.responseCode
                    conn.disconnect()

                    val refreshIntent = Intent(context, BemLembradoWidgetProvider::class.java).apply {
                        action = BemLembradoWidgetProvider.ACTION_REFRESH
                    }
                    context.sendBroadcast(refreshIntent)
                } catch (_: Exception) {
                } finally {
                    pendingResult.finish()
                }
            }
            return
        }

        val titulo = intent.getStringExtra("titulo") ?: "Lembrete"
        val categoria = intent.getStringExtra("categoria") ?: "tarefa"
        val notifType = intent.getStringExtra("tipo_notificacao") ?: "padrao"
        val attempt = intent.getIntExtra("attempt", 1)
        val maxAttempts = intent.getIntExtra("max_attempts", 5)
        val intervalMin = intent.getIntExtra("interval_min", 2)

        showAlarmNotification(context, itemId, titulo, categoria, attempt)

        val isAlarmMode = categoria == "medicacao" || notifType == "alarme"
        if (isAlarmMode && attempt < maxAttempts) {
            AlarmScheduler.scheduleSnooze(
                context,
                itemId,
                titulo,
                categoria,
                notifType,
                attempt + 1,
                maxAttempts,
                intervalMin
            )
        }
    }

    private fun showAlarmNotification(
        context: Context,
        itemId: Int,
        titulo: String,
        categoria: String,
        attempt: Int
    ) {
        val notifMgr = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val soundUri = RingtoneManager.getDefaultUri(
                if (categoria == "medicacao") RingtoneManager.TYPE_ALARM else RingtoneManager.TYPE_NOTIFICATION
            ) ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)

            val attrs = AudioAttributes.Builder()
                .setUsage(if (categoria == "medicacao") AudioAttributes.USAGE_ALARM else AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()

            val channel = NotificationChannel(
                CHANNEL_ID,
                "Alarmes e Lembretes",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Dispara alarmes de medicamentos e lembretes agendados mesmo com o app fechado"
                enableVibration(true)
                vibrationPattern = longArrayOf(0, 400, 200, 400)
                setSound(soundUri, attrs)
                lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
            }
            notifMgr.createNotificationChannel(channel)
        }

        val openIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val openPending = PendingIntent.getActivity(
            context,
            itemId * 10 + 1,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val confirmIntent = Intent(context, AlarmReceiver::class.java).apply {
            action = ACTION_CONFIRM_TAKEN
            putExtra("item_id", itemId)
        }
        val confirmPending = PendingIntent.getBroadcast(
            context,
            itemId * 10 + 2,
            confirmIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val labelTitle = if (categoria == "medicacao") {
            if (attempt > 1) "Lembrete de Remédio (${attempt}ª tentativa)" else "Hora do Remédio"
        } else {
            "Lembrete Bem Lembrado"
        }

        val bodyText = if (categoria == "medicacao") {
            "Você precisa confirmar: $titulo"
        } else {
            titulo
        }

        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_app_logo)
            .setContentTitle(labelTitle)
            .setContentText(bodyText)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(if (categoria == "medicacao") NotificationCompat.CATEGORY_ALARM else NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(openPending)
            .addAction(0, if (categoria == "medicacao") "Já Tomei" else "Concluir", confirmPending)

        notifMgr.notify(itemId, builder.build())
    }
}
