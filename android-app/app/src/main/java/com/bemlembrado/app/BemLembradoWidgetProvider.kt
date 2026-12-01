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
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

class BemLembradoWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_REFRESH = "com.bemlembrado.app.ACTION_REFRESH_WIDGET"
        private val executor = Executors.newSingleThreadExecutor()
        private val mainHandler = Handler(Looper.getMainLooper())
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        val pendingResult = goAsync()
        fetchAndUpdateWidgets(context, appWidgetManager, appWidgetIds, false) {
            pendingResult.finish()
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == ACTION_REFRESH) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, BemLembradoWidgetProvider::class.java))
            if (ids.isNotEmpty()) {
                val pendingResult = goAsync()
                fetchAndUpdateWidgets(context, manager, ids, true) {
                    pendingResult.finish()
                }
            }
            return
        }
        super.onReceive(context, intent)
    }

    private fun buildBaseRemoteViews(context: Context): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_bem_lembrado)

        val openAppIntent = Intent(context, MainActivity::class.java)
        val openPending = PendingIntent.getActivity(
            context, 0, openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_root, openPending)

        val micIntent = Intent(context, MainActivity::class.java).apply {
            putExtra("target_url", "https://bem-lembrado.onrender.com/?action=record")
        }
        val micPending = PendingIntent.getActivity(
            context, 1, micIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.btn_widget_mic, micPending)

        val refreshIntent = Intent(context, BemLembradoWidgetProvider::class.java).apply {
            action = ACTION_REFRESH
        }
        val refreshPending = PendingIntent.getBroadcast(
            context, 2, refreshIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.btn_widget_refresh, refreshPending)
        return views
    }

    private fun fetchAndUpdateWidgets(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
        showLoading: Boolean,
        onDone: () -> Unit
    ) {
        val prefs = context.getSharedPreferences("BemLembradoPrefs", Context.MODE_PRIVATE)
        val userId = prefs.getString("usuario_id", "") ?: ""
        val depId = prefs.getString("dependente_id", "") ?: ""

        if (userId.isEmpty()) {
            val views = buildBaseRemoteViews(context)
            views.setTextViewText(R.id.widget_badge, "Conectar")
            views.setTextViewText(R.id.widget_next_title, "Bem Lembrado")
            views.setTextViewText(R.id.widget_next_time, "Abra o app para conectar sua conta")
            for (id in appWidgetIds) {
                appWidgetManager.updateAppWidget(id, views)
            }
            onDone()
            return
        }

        val initialViews = buildBaseRemoteViews(context)
        if (showLoading) {
            initialViews.setTextViewText(R.id.widget_next_time, "Atualizando...")
        }
        for (id in appWidgetIds) {
            appWidgetManager.updateAppWidget(id, initialViews)
        }

        executor.execute {
            try {
                val encodedId = URLEncoder.encode(userId, "UTF-8")
                var urlStr = "https://bem-lembrado.onrender.com/api/widget/summary?usuario_id=$encodedId"
                if (depId.isNotEmpty()) {
                    urlStr += "&dependente_id=" + URLEncoder.encode(depId, "UTF-8")
                }

                val conn = URL(urlStr).openConnection() as HttpURLConnection
                conn.requestMethod = "GET"
                conn.setRequestProperty("User-Agent", "BemLembradoAndroid/1.0")
                conn.connectTimeout = 20000
                conn.readTimeout = 20000

                if (conn.responseCode == 200) {
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val json = JSONObject(body)
                    val pendingCount = json.optInt("pending_count", 0)
                    val nextItem = json.optJSONObject("next_item")
                    val nowStamp = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())

                    val titleText: String
                    val timeText: String
                    if (nextItem != null) {
                        titleText = nextItem.optString("titulo", "Lembrete")
                        val iso = nextItem.optString("data_hora_alvo", "")
                        timeText = if (iso.length >= 16 && iso != "null") {
                            val datePart = iso.substring(8, 10) + "/" + iso.substring(5, 7)
                            val hourPart = iso.substring(11, 16)
                            "$datePart às $hourPart · $nowStamp"
                        } else {
                            "Para hoje · $nowStamp"
                        }
                    } else {
                        titleText = "Tudo em dia!"
                        timeText = "Sem pendências · $nowStamp"
                    }

                    mainHandler.post {
                        val updatedViews = buildBaseRemoteViews(context)
                        updatedViews.setTextViewText(R.id.widget_badge, "$pendingCount pendentes")
                        updatedViews.setTextViewText(R.id.widget_next_title, titleText)
                        updatedViews.setTextViewText(R.id.widget_next_time, timeText)
                        for (id in appWidgetIds) {
                            appWidgetManager.updateAppWidget(id, updatedViews)
                        }
                        onDone()
                    }
                } else {
                    mainHandler.post {
                        val errViews = buildBaseRemoteViews(context)
                        errViews.setTextViewText(R.id.widget_next_time, "Toque em Atualizar")
                        for (id in appWidgetIds) {
                            appWidgetManager.updateAppWidget(id, errViews)
                        }
                        onDone()
                    }
                }
                conn.disconnect()
            } catch (_: Exception) {
                mainHandler.post {
                    val errViews = buildBaseRemoteViews(context)
                    errViews.setTextViewText(R.id.widget_next_time, "Aguardando servidor...")
                    for (id in appWidgetIds) {
                        appWidgetManager.updateAppWidget(id, errViews)
                    }
                    onDone()
                }
            }
        }
    }
}
