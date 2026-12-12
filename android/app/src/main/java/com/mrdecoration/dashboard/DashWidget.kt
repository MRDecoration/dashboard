package com.mrdecoration.dashboard

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.os.Bundle
import android.os.SystemClock
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.text.NumberFormat
import java.util.Calendar
import java.util.Locale

class DashWidget : AppWidgetProvider() {

    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
        ids.forEach { render(c, m, it) }
        UpdateWorker.schedule(c)
        // نحدّث فقط إذا كانت البيانات قديمة (يمنع حلقة تحديث لا نهائية مع WorkManager)
        if (System.currentTimeMillis() - Data.cached(c).optLong("t", 0) > 5 * 60_000) UpdateWorker.now(c)
    }

    override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, id: Int, o: Bundle) {
        render(c, m, id)
    }

    override fun onEnabled(c: Context) {
        UpdateWorker.schedule(c)
    }

    override fun onReceive(c: Context, i: Intent) {
        super.onReceive(c, i)
        if (i.action == ACTION_REFRESH) UpdateWorker.now(c)
    }

    companion object {
        const val ACTION_REFRESH = "com.mrdecoration.dashboard.REFRESH"

        private val PR = listOf("Fajr" to "الفجر", "Dhuhr" to "الظهر", "Asr" to "العصر", "Maghrib" to "المغرب", "Isha" to "العشاء")
        private val NAMES = mapOf(
            "USD" to "الدولار", "EUR" to "اليورو", "GBP" to "الإسترليني", "SAR" to "الريال السعودي", "AED" to "الدرهم",
            "KWD" to "الدينار الكويتي", "QAR" to "الريال القطري", "EGP" to "الجنيه", "JOD" to "الدينار الأردني",
            "TRY" to "الليرة", "CNY" to "اليوان", "BHD" to "الدينار البحريني", "OMR" to "الريال العماني"
        )
        private val WX = mapOf(
            0 to "☀️", 1 to "🌤️", 2 to "⛅", 3 to "☁️", 45 to "🌫️", 48 to "🌫️", 51 to "🌦️", 53 to "🌦️", 55 to "🌧️",
            61 to "🌦️", 63 to "🌧️", 65 to "🌧️", 71 to "🌨️", 73 to "❄️", 75 to "❄️", 80 to "🌦️", 81 to "🌧️",
            82 to "⛈️", 95 to "⛈️", 96 to "⛈️", 99 to "⛈️"
        )

        fun updateAll(c: Context) {
            val m = AppWidgetManager.getInstance(c)
            m.getAppWidgetIds(ComponentName(c, DashWidget::class.java)).forEach { render(c, m, it) }
        }

        private fun fmt(v: Double, d: Int = 0): String {
            if (v.isNaN() || v.isInfinite()) return "—"
            val f = NumberFormat.getInstance(Locale.US)
            f.maximumFractionDigits = d
            return f.format(v)
        }

        private fun smart(v: Double) = if (v.isNaN()) "—" else fmt(v, if (v >= 1000) 0 else if (v >= 10) 2 else 4)

        private fun t12(hm: String): String {
            val p = hm.take(5).split(":")
            var h = p[0].toIntOrNull() ?: return hm
            val ap = if (h < 12) "ص" else "م"
            h = if (h % 12 == 0) 12 else h % 12
            return "$h:${p.getOrElse(1) { "00" }} $ap"
        }

        private fun color(s: String, fb: Int): Int = try { Color.parseColor(s) } catch (e: Exception) { fb }

        private fun background(c: Context, s: Data.Settings, wDp: Int, hDp: Int): Bitmap {
            val dens = c.resources.displayMetrics.density
            val w = (wDp * dens).toInt().coerceIn(200, 1100)
            val h = (hDp * dens).toInt().coerceIn(150, 1100)
            val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val cv = Canvas(bmp)
            val r = (s.radius.toFloat().coerceIn(6f, 34f)) * dens
            val rect = RectF(0f, 0f, w.toFloat(), h.toFloat())
            val cols = intArrayOf(color(s.bg[0], 0xFF0F2027.toInt()), color(s.bg[1], 0xFF203A43.toInt()), color(s.bg[2], 0xFF2C5364.toInt()))
            val p = Paint(Paint.ANTI_ALIAS_FLAG)
            p.shader = LinearGradient(0f, 0f, w.toFloat(), h.toFloat(), cols, floatArrayOf(0f, .55f, 1f), Shader.TileMode.CLAMP)
            cv.drawRoundRect(rect, r, r, p)
            // توهج اللون الرئيسي (لمسة زجاجية)
            val acc = color(s.accent, 0xFF38BDF8.toInt())
            val glow = Paint(Paint.ANTI_ALIAS_FLAG)
            val gr = w * .55f
            glow.shader = RadialGradient(w * .1f, h * .05f, gr, Color.argb(110, Color.red(acc), Color.green(acc), Color.blue(acc)), Color.TRANSPARENT, Shader.TileMode.CLAMP)
            cv.save()
            val clip = android.graphics.Path().apply { addRoundRect(rect, r, r, android.graphics.Path.Direction.CW) }
            cv.clipPath(clip)
            cv.drawCircle(w * .1f, h * .05f, gr, glow)
            cv.restore()
            val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = dens; this.color = Color.argb(70, 255, 255, 255) }
            cv.drawRoundRect(RectF(dens / 2, dens / 2, w - dens / 2, h - dens / 2), r, r, stroke)
            return bmp
        }

        fun render(c: Context, m: AppWidgetManager, id: Int) {
            val o = m.getAppWidgetOptions(id)
            val minW = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250)
            val minH = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110)
            val maxH = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 180)
            val large = minH >= 190
            val v = RemoteViews(c.packageName, if (large) R.layout.widget_large else R.layout.widget_small)
            val s = Data.settings(c)
            val d = Data.cached(c)

            v.setImageViewBitmap(R.id.bg, background(c, s, minW, maxH.coerceAtLeast(minH)))

            // الذهب
            val rates: JSONObject? = d.optJSONObject("rates")
            val usdL = rates?.optDouble(s.currency, Double.NaN) ?: Double.NaN
            val xau = d.optDouble("xau", Double.NaN)
            fun gold(k: Int) = xau / Data.OZ * usdL * k / 24.0 * (1 + s.premium / 100)
            v.setTextViewText(R.id.goldV, fmt(gold(21)))
            val prev = d.optDouble("xauPrev", Double.NaN)
            val chg = if (!prev.isNaN() && !xau.isNaN()) (xau - prev) / prev * 100 else Double.NaN
            val chgTxt = if (chg.isNaN()) "" else (if (chg >= 0) "  ▲" else "  ▼") + String.format(Locale.US, "%.2f%%", kotlin.math.abs(chg))
            v.setTextViewText(R.id.goldS, "${s.currency}/جم · عيار 24: ${fmt(gold(24))}$chgTxt")

            // العملات
            fun rate(cur: String): Double {
                val r = rates?.optDouble(cur, Double.NaN) ?: Double.NaN
                return if (r.isNaN() || r == 0.0) Double.NaN else usdL / r
            }
            val c0 = s.watch.first()
            v.setTextViewText(R.id.fxL, "💵 ${NAMES[c0] ?: c0}")
            v.setTextViewText(R.id.fxV, smart(rate(c0)))
            v.setTextViewText(R.id.fxS, s.watch.drop(1).take(2).joinToString(" · ") { "${NAMES[it] ?: it}: ${smart(rate(it))}" })

            // الطقس
            val wx = d.optJSONObject("wx")
            val cur = wx?.optJSONObject("current")
            v.setTextViewText(R.id.wxL, "🌡️ ${s.cityName}")
            if (cur != null) {
                val code = cur.optInt("weather_code", -1)
                val icon = if (cur.optInt("is_day", 1) == 0 && code <= 1) "🌙" else (WX[code] ?: "🌡️")
                v.setTextViewText(R.id.wxV, "${fmt(cur.optDouble("temperature_2m"))}°  $icon")
                val daily = wx?.optJSONObject("daily")
                val mx = daily?.optJSONArray("temperature_2m_max")?.optDouble(0) ?: Double.NaN
                val mn = daily?.optJSONArray("temperature_2m_min")?.optDouble(0) ?: Double.NaN
                v.setTextViewText(R.id.wxS, "العظمى ${fmt(mx)}° · الصغرى ${fmt(mn)}°")
            }

            // الصلاة القادمة مع عدّاد تنازلي حي
            val pr = d.optJSONObject("pr")
            if (pr != null) {
                val now = Calendar.getInstance()
                var name = "الفجر"; var hm = pr.optString("Fajr", "05:00"); var target: Calendar? = null
                for ((k, n) in PR) {
                    val t = pr.optString(k, ""); if (t.length < 5) continue
                    val cal = Calendar.getInstance().apply {
                        set(Calendar.HOUR_OF_DAY, t.take(2).toIntOrNull() ?: 0); set(Calendar.MINUTE, t.substring(3, 5).toIntOrNull() ?: 0)
                        set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
                    }
                    if (cal.after(now)) { name = n; hm = t; target = cal; break }
                }
                if (target == null) target = Calendar.getInstance().apply {
                    add(Calendar.DAY_OF_YEAR, 1)
                    set(Calendar.HOUR_OF_DAY, hm.take(2).toIntOrNull() ?: 5); set(Calendar.MINUTE, hm.substring(3, 5).toIntOrNull() ?: 0)
                    set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
                }
                val left = target!!.timeInMillis - System.currentTimeMillis()
                v.setChronometer(R.id.prV, SystemClock.elapsedRealtime() + left, null, true)
                v.setChronometerCountDown(R.id.prV, true)
                v.setTextViewText(R.id.prL, "🕌 $name")
                v.setTextViewText(R.id.prS, "الأذان ${t12(hm)}")
            }

            // مواد البناء (الحجم الكبير)
            if (large) {
                val mats: JSONArray = d.optJSONArray("mats") ?: runCatching {
                    JSONArray(Data.prefs(c).getString("materials", null) ?: "[]")
                }.getOrDefault(JSONArray())
                val lines = mutableListOf<String>()
                for (k in 0 until mats.length()) {
                    val mo = mats.optJSONObject(k) ?: continue
                    val p = mo.optDouble("price", Double.NaN); if (p.isNaN()) continue
                    val unit = mo.optString("unit", "")
                    lines.add("• ${mo.optString("name")}: ${fmt(p, 2)} ${s.currency}${if (unit.isNotBlank()) " / $unit" else ""}")
                    if (lines.size >= 5) break
                }
                v.setTextViewText(R.id.mats, if (lines.isEmpty()) "🏗️ أضف أسعار مواد البناء من التطبيق" else "🏗️ مواد البناء\n" + lines.joinToString("\n"))
            }

            // آخر تحديث
            val t = d.optLong("t", 0)
            if (t > 0) {
                val cal = Calendar.getInstance().apply { timeInMillis = t }
                v.setTextViewText(R.id.upd, String.format(Locale.US, "%d:%02d", cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE)))
            } else v.setTextViewText(R.id.upd, "جارٍ التحميل…")

            // ألوان الوضع الفاتح واللون الرئيسي
            val acc = color(s.accent, 0xFF38BDF8.toInt())
            v.setTextColor(R.id.title, acc)
            v.setTextColor(R.id.prV, acc)
            if (s.light) {
                val main = 0xFF14213D.toInt(); val muted = 0xA614213D.toInt()
                listOf(R.id.goldV, R.id.fxV, R.id.wxV, R.id.btnRefresh).forEach { v.setTextColor(it, main) }
                listOf(R.id.goldL, R.id.goldS, R.id.fxL, R.id.fxS, R.id.wxL, R.id.wxS, R.id.prL, R.id.prS, R.id.upd).forEach { v.setTextColor(it, muted) }
                if (large) v.setTextColor(R.id.mats, main)
            }

            // الضغط يفتح التطبيق، وزر ⟳ يحدّث
            val open = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            v.setOnClickPendingIntent(R.id.root, open)
            val ref = PendingIntent.getBroadcast(c, 1, Intent(c, DashWidget::class.java).setAction(ACTION_REFRESH), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            v.setOnClickPendingIntent(R.id.btnRefresh, ref)

            m.updateAppWidget(id, v)
        }
    }
}
