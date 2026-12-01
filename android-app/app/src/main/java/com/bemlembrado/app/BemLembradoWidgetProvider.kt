package com.bemlembrado.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.widget.RemoteViews
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.Executors

class BemLembradoWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_REFRESH = "com.bemlembrado.app.ACTION_REFRESH_WIDGET"
        private val executor = Executors.newSingleThreadExecutor()
        private val mainHandler = Handler(Looper.getMainLooper())
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateWidgetData(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_REFRESH) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, BemLembradoWidgetProvider::class.java))
            onUpdate(context, manager, ids)
        }
    }

    private fun updateWidgetData(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
        val views = RemoteViews(context.packageName, R.layout.widget_bem_lembrado)

        // Clique no corpo do widget abre o app
        val openAppIntent = Intent(context, MainActivity::class.java)
        val openPending = PendingIntent.getActivity(
            context, 0, openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_root, openPending)

        // Botão Falar abre o microfone diretamente
        val micIntent = Intent(context, MainActivity::class.java).apply {
            putExtra("target_url", "https://bem-lembrado.onrender.com/?action=record")
        }
        val micPending = PendingIntent.getActivity(
            context, 1, micIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.btn_widget_mic, micPending)

        // Botão Atualizar recarrega o próximo lembrete
        val refreshIntent = Intent(context, BemLembradoWidgetProvider::class.java).apply {
            action = ACTION_REFRESH
        }
        val refreshPending = PendingIntent.getBroadcast(
            context, 2, refreshIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.btn_widget_refresh, refreshPending)

        appWidgetManager.updateAppWidget(appWidgetId, views)

        // Busca resumo atualizado em background
        val prefs = context.getSharedPreferences("BemLembradoPrefs", Context.MODE_PRIVATE)
        val userId = prefs.getString("usuario_id", "idoso") ?: "idoso"

        executor.execute {
            try {
                val encodedId = URLEncoder.encode(userId, "UTF-8")
                val url = URL("https://bem-lembrado.onrender.com/api/widget/summary?usuario_id=$encodedId")
                val conn = url.openConnection() as HttpURLConnection
                conn.requestMethod = "GET"
                conn.connectTimeout = 10000
                conn.readTimeout = 10000

                if (conn.responseCode == 200) {
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val json = JSONObject(body)
                    val pendingCount = json.optInt("pending_count", 0)
                    val nextItem = json.optJSONObject("next_item")

                    val titleText: String
                    val timeText: String
                    if (nextItem != null) {
                        titleText = nextItem.optString("titulo", "Lembrete")
                        val iso = nextItem.optString("data_hora_alvo", "")
                        timeText = if (iso.length >= 16 && iso != "null") {
                            val datePart = iso.substring(8, 10) + "/" + iso.substring(5, 7)
                            val hourPart = iso.substring(11, 16)
                            "$datePart às $hourPart"
                        } else {
                            "Para hoje"
                        }
                    } else {
                        titleText = "Tudo em dia!"
                        timeText = "Nenhum lembrete pendente"
                    }

                    mainHandler.post {
                        views.setTextViewText(R.id.widget_badge, "$pendingCount pendentes")
                        views.setTextViewText(R.id.widget_next_title, titleText)
                        views.setTextViewText(R.id.widget_next_time, timeText)
                        appWidgetManager.updateAppWidget(appWidgetId, views)
                    }
                }
                conn.disconnect()
            } catch (_: Exception) {
                mainHandler.post {
                    views.setTextViewText(R.id.widget_next_time, "Toque em Atualizar")
                    appWidgetManager.updateAppWidget(appWidgetId, views)
                }
            }
        }
    }
}
