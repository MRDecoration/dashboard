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
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.os.Bundle
import android.os.SystemClock
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.text.TextUtils
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * ويدجيت «لوحتي»: التصميم كله مرسوم على Canvas (زجاج، بلاطات، رسم بياني، جدول الصلوات، توقعات، مواد البناء)
 * ويتكيّف مع حجم الويدجيت؛ وفوقه كبسولة الصلاة القادمة بعدّاد تنازلي حي وزر التحديث.
 */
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
        private val FLAGS = mapOf(
            "USD" to "🇺🇸", "EUR" to "🇪🇺", "GBP" to "🇬🇧", "SAR" to "🇸🇦", "AED" to "🇦🇪", "KWD" to "🇰🇼", "QAR" to "🇶🇦",
            "EGP" to "🇪🇬", "JOD" to "🇯🇴", "TRY" to "🇹🇷", "CNY" to "🇨🇳", "BHD" to "🇧🇭", "OMR" to "🇴🇲"
        )
        private val WX = mapOf(
            0 to "☀️", 1 to "🌤️", 2 to "⛅", 3 to "☁️", 45 to "🌫️", 48 to "🌫️", 51 to "🌦️", 53 to "🌦️", 55 to "🌧️",
            61 to "🌦️", 63 to "🌧️", 65 to "🌧️", 71 to "🌨️", 73 to "❄️", 75 to "❄️", 80 to "🌦️", 81 to "🌧️",
            82 to "⛈️", 95 to "⛈️", 96 to "⛈️", 99 to "⛈️"
        )
        private fun wxDesc(c: Int) = when (c) {
            0 -> "صافٍ"; 1 -> "صافٍ غالباً"; 2 -> "غائم جزئياً"; 3 -> "غائم"; 45, 48 -> "ضباب"
            in 51..57 -> "رذاذ"; in 61..67 -> "أمطار"; in 71..77 -> "ثلوج"; in 80..82 -> "زخات مطر"; in 95..99 -> "عواصف رعدية"
            else -> ""
        }

        fun updateAll(c: Context) {
            val m = AppWidgetManager.getInstance(c)
            m.getAppWidgetIds(ComponentName(c, DashWidget::class.java)).forEach { render(c, m, it) }
        }

        // ───────── تنسيق ─────────
        private var arab = false
        private fun dg(s: String): String = if (!arab) s else s.map { if (it in '0'..'9') '٠' + (it - '0') else it }.joinToString("")
        private fun fmt(v: Double, d: Int = 0): String {
            if (v.isNaN() || v.isInfinite()) return "—"
            val f = NumberFormat.getInstance(Locale.US); f.maximumFractionDigits = d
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
        private fun withA(c: Int, a: Float) = Color.argb((a.coerceIn(0f, 1f) * 255).toInt(), Color.red(c), Color.green(c), Color.blue(c))
        private fun lum(c: Int) = (0.299 * Color.red(c) + 0.587 * Color.green(c) + 0.114 * Color.blue(c)) / 255

        /** أدوات الرسم بوحدات dp */
        private class Pen(val cv: Canvas, val dp: Float, val sp: Float, val txt: Int, val muted: Int, val acc: Int, val tile: Int, val stroke: Int, val rad: Float) {
            val bold: Typeface = Typeface.create("sans-serif", Typeface.BOLD)
            val medium: Typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            val regular: Typeface = Typeface.create("sans-serif", Typeface.NORMAL)

            /** نص من اليمين لليسار داخل صندوق عرضه w؛ يرجع ارتفاعه بالـ dp */
            fun text(s: String, x: Float, y: Float, w: Float, size: Float, col: Int = txt, tf: Typeface = regular,
                     align: Layout.Alignment = Layout.Alignment.ALIGN_NORMAL, lines: Int = 1, draw: Boolean = true): Float {
                if (w <= 2) return 0f
                val tp = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { textSize = size * sp; color = col; typeface = tf }
                val str = dg(s)
                val l = StaticLayout.Builder.obtain(str, 0, str.length, tp, (w * dp).toInt())
                    .setAlignment(align).setTextDirection(TextDirectionHeuristics.RTL)
                    .setMaxLines(lines).setEllipsize(TextUtils.TruncateAt.END).setIncludePad(false).build()
                if (draw) { cv.save(); cv.translate(x * dp, y * dp); l.draw(cv); cv.restore() }
                return l.height / dp
            }
            fun width(s: String, size: Float, tf: Typeface = regular): Float {
                val tp = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { textSize = size * sp; typeface = tf }
                return tp.measureText(dg(s)) / dp
            }
            fun round(x: Float, y: Float, w: Float, h: Float, r: Float, fill: Int, line: Int = 0) {
                val rf = RectF(x * dp, y * dp, (x + w) * dp, (y + h) * dp)
                cv.drawRoundRect(rf, r * dp, r * dp, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = fill })
                if (line != 0) cv.drawRoundRect(RectF(rf.left + dp / 2, rf.top + dp / 2, rf.right - dp / 2, rf.bottom - dp / 2), r * dp, r * dp,
                    Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = dp; color = line })
            }
            fun tileBox(x: Float, y: Float, w: Float, h: Float) {
                round(x, y, w, h, rad, tile, stroke)
                // لمعة زجاجية علوية خفيفة
                val p = Paint(Paint.ANTI_ALIAS_FLAG)
                p.shader = LinearGradient(0f, y * dp, 0f, (y + h * .5f) * dp, Color.argb(28, 255, 255, 255), Color.TRANSPARENT, Shader.TileMode.CLAMP)
                cv.drawRoundRect(RectF(x * dp, y * dp, (x + w) * dp, (y + h) * dp), rad * dp, rad * dp, p)
            }
            /** شارة تغيّر ▲/▼ ملوّنة — ترسم يساراً عند x (حافة يسرى) وترجع عرضها */
            fun chip(pct: Double, x: Float, y: Float, size: Float = 9.5f): Float {
                if (pct.isNaN() || pct.isInfinite()) return 0f
                val up = pct >= 0
                val col = if (up) Color.rgb(52, 211, 153) else Color.rgb(248, 113, 113)
                val s = (if (up) "▲ " else "▼ ") + String.format(Locale.US, "%.2f%%", abs(pct))
                val w = width(s, size, bold) + 10
                round(x, y, w, size + 7, (size + 7) / 2, withA(col, .2f))
                text(s, x, y + 3.2f, w, size, col, bold, Layout.Alignment.ALIGN_CENTER)
                return w
            }
            fun spark(vals: List<Double>, x: Float, y: Float, w: Float, h: Float) {
                if (vals.size < 2 || w < 20 || h < 6) return
                val lo = vals.min(); val hi = vals.max(); val rg = if (hi - lo < 1e-9) 1.0 else hi - lo
                val pts = vals.mapIndexed { i, v -> (x + w * i / (vals.size - 1)) * dp to (y + h - (h * ((v - lo) / rg)).toFloat()) * dp }
                val line = Path().apply { moveTo(pts[0].first, pts[0].second); pts.drop(1).forEach { lineTo(it.first, it.second) } }
                val area = Path(line).apply { lineTo(pts.last().first, (y + h) * dp); lineTo(pts[0].first, (y + h) * dp); close() }
                cv.drawPath(area, Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = LinearGradient(0f, y * dp, 0f, (y + h) * dp, withA(acc, .35f), Color.TRANSPARENT, Shader.TileMode.CLAMP) })
                cv.drawPath(line, Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 1.6f * dp; color = acc; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND })
                cv.drawCircle(pts.last().first, pts.last().second, 2.4f * dp, Paint(Paint.ANTI_ALIAS_FLAG).apply { color = acc })
            }
        }

        fun render(c: Context, m: AppWidgetManager, id: Int) {
            val o = m.getAppWidgetOptions(id)
            val W = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250).coerceAtLeast(150)
            val H = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 180).coerceAtLeast(o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110)).coerceAtLeast(100)
            val s = Data.settings(c)
            val d = Data.cached(c)
            arab = s.arabDigits
            val v = RemoteViews(c.packageName, R.layout.widget)

            // الألوان
            val acc = color(s.wAccent, 0xFF38BDF8.toInt())
            val light = s.wLight
            val txt = if (light) 0xFF14213D.toInt() else Color.WHITE
            val muted = withA(txt, if (light) .62f else .7f)
            val onAcc = if (lum(acc) > .62) 0xFF111111.toInt() else Color.WHITE
            val tileA = s.wTile.toFloat()
            val tile = if (light) withA(Color.WHITE, (tileA * 2.4f + .18f).coerceAtMost(.85f)) else withA(Color.WHITE, tileA * .75f + .03f)
            val stroke = withA(Color.WHITE, if (light) .7f else (tileA + .12f).coerceAtMost(.45f))

            // لوحة الرسم
            val dens = c.resources.displayMetrics.density
            val scale = min(dens, min(1150f / W, 1150f / H))
            val bmp = Bitmap.createBitmap((W * scale).toInt(), (H * scale).toInt(), Bitmap.Config.ARGB_8888)
            val cv = Canvas(bmp)
            val rad = s.wRadius.toFloat().coerceIn(6f, 34f)
            val pen = Pen(cv, scale, scale * c.resources.configuration.fontScale.coerceIn(.85f, 1.15f), txt, muted, acc, tile, stroke, (rad * .62f).coerceAtLeast(8f))
            drawBackground(cv, s, scale, W.toFloat(), H.toFloat(), rad, acc)

            // ───── البيانات ─────
            val rates: JSONObject? = d.optJSONObject("rates")
            val usdL = rates?.optDouble(s.currency, Double.NaN) ?: Double.NaN
            val xau = d.optDouble("xau", Double.NaN)
            fun gold(k: Int) = xau / Data.OZ * usdL * k / 24.0 * (1 + s.premium / 100)
            fun rate(cur: String): Double { val r = rates?.optDouble(cur, Double.NaN) ?: Double.NaN; return if (r.isNaN() || r == 0.0) Double.NaN else usdL / r }
            val hist = d.optJSONObject("hist")
            fun series(k: String): List<Double> { val a = hist?.optJSONArray(k) ?: return emptyList(); return (0 until a.length()).mapNotNull { a.optJSONObject(it)?.optDouble("v")?.takeIf { x -> !x.isNaN() } } }
            fun change(k: String): Double { val l = series(k); return if (l.size >= 2) (l.last() - l[l.size - 2]) / l[l.size - 2] * 100 else Double.NaN }
            val gSeries = series("g"); val fSeries = series("f")
            val gChg = change("g").takeIf { !it.isNaN() } ?: run {
                val p = d.optDouble("xauPrev", Double.NaN); if (!p.isNaN() && !xau.isNaN()) (xau - p) / p * 100 else Double.NaN
            }
            val wx = d.optJSONObject("wx")
            val cur = wx?.optJSONObject("current")
            val daily = wx?.optJSONObject("daily")
            val code = cur?.optInt("weather_code", -1) ?: -1
            val wIcon = if (cur?.optInt("is_day", 1) == 0 && code <= 1) "🌙" else (WX[code] ?: "🌡️")
            val temp = cur?.optDouble("temperature_2m", Double.NaN) ?: Double.NaN
            val tMax = daily?.optJSONArray("temperature_2m_max")?.optDouble(0) ?: Double.NaN
            val tMin = daily?.optJSONArray("temperature_2m_min")?.optDouble(0) ?: Double.NaN
            val pr = d.optJSONObject("pr")
            val next = nextPrayer(pr)

            // ───── الرأس: التاريخ (يمين) — الكبسولة وزر التحديث مرسومين فوقه (يسار) ─────
            val pad = 10f
            val headW = W - pad * 2 - 182f
            val ar = Locale.forLanguageTag("ar-EG-u-nu-latn")
            val dayStr = SimpleDateFormat("EEEE d MMMM", ar).format(Calendar.getInstance().time)
            val hijri = d.optString("hijri", "")
            if (headW > 50) {
                pen.text(dayStr, pad + 182f, 8f, headW, 12.5f, txt, pen.bold)
                pen.text(listOf(hijri, s.cityName).filter { it.isNotBlank() }.joinToString(" · "), pad + 182f, 25f, headW, 9.5f, muted)
            }
            var y = 44f
            val gap = 7f
            val inner = W - pad * 2

            if (H < 150) {
                // ───── صغير: صف بلاطات ─────
                val n = if (W >= 330) 4 else 3
                val tw = (inner - gap * (n - 1)) / n
                val th = H - y - pad
                val tiles = mutableListOf<(Float) -> Unit>()
                tiles += { x -> miniTile(pen, x, y, tw, th, "🪙", "ذهب 21", fmt(gold(21)), s.currency + "/جم", gChg, gSeries) }
                val c0 = s.watch.first()
                tiles += { x -> miniTile(pen, x, y, tw, th, FLAGS[c0] ?: "💵", NAMES[c0] ?: c0, smart(rate(c0)), s.currency, change("f"), fSeries) }
                tiles += { x -> miniTile(pen, x, y, tw, th, wIcon, s.cityName, if (temp.isNaN()) "—" else "${fmt(temp)}°", if (tMax.isNaN()) "" else "${fmt(tMax)}° / ${fmt(tMin)}°", Double.NaN, emptyList()) }
                if (n == 4) {
                    val c1 = s.watch.getOrNull(1)
                    if (c1 != null) tiles += { x -> miniTile(pen, x, y, tw, th, FLAGS[c1] ?: "💱", NAMES[c1] ?: c1, smart(rate(c1)), s.currency, Double.NaN, emptyList()) }
                    else tiles += { x -> miniTile(pen, x, y, tw, th, "🪙", "ذهب 24", fmt(gold(24)), s.currency + "/جم", Double.NaN, emptyList()) }
                }
                // من اليمين لليسار
                tiles.forEachIndexed { i, f -> f(W - pad - tw - i * (tw + gap)) }
            } else {
                // ───── متوسط/كبير ─────
                val rest = H - y - pad
                val showFx = H >= 235
                val prH = 46f
                val fxH = if (showFx) 40f else 0f
                val matsOn = s.wMats && H >= 330
                var heroH = (rest - prH - gap - (if (showFx) fxH + gap else 0f)).let { if (matsOn) min(it, max(108f, rest * .34f)) else it }
                heroH = heroH.coerceAtLeast(70f)

                // البطل: الطقس (يمين) + الذهب (يسار)
                val hw = (inner - gap) / 2
                val xr = W - pad - hw
                pen.tileBox(xr, y, hw, heroH)
                run {
                    val big = min(30f, heroH * .3f)
                    pen.text(wIcon, xr + 8, y + 8, hw - 16, big * .9f, txt, align = Layout.Alignment.ALIGN_OPPOSITE)
                    pen.text("🌡️ " + s.cityName, xr + 10, y + 9, hw - 20 - big, 10f, muted)
                    pen.text(if (temp.isNaN()) "—" else "${fmt(temp)}°", xr + 10, y + 22, hw - 20, big, txt, pen.bold)
                    var yy = y + 24 + big * 1.15f
                    val desc = listOf(wxDesc(code), if (tMax.isNaN()) "" else "↑${fmt(tMax)}°  ↓${fmt(tMin)}°").filter { it.isNotBlank() }.joinToString(" · ")
                    if (yy + 12 < y + heroH) { pen.text(desc, xr + 10, yy, hw - 20, 9.5f, muted); yy += 14 }
                    val feels = cur?.optDouble("apparent_temperature", Double.NaN) ?: Double.NaN
                    val hum = cur?.optInt("relative_humidity_2m", -1) ?: -1
                    val wind = cur?.optDouble("wind_speed_10m", Double.NaN) ?: Double.NaN
                    if (yy + 12 < y + heroH && !feels.isNaN())
                        pen.text("💧${hum}%  💨${fmt(wind)} كم/س  · محسوسة ${fmt(feels)}°", xr + 10, yy, hw - 20, 9f, muted)
                    yy += 15
                    // توقعات الأيام القادمة
                    val codes = daily?.optJSONArray("weather_code"); val mx = daily?.optJSONArray("temperature_2m_max"); val tm = daily?.optJSONArray("time")
                    if (codes != null && mx != null && tm != null && y + heroH - yy >= 34) {
                        val k = min(3, codes.length() - 1); val cw = (hw - 20) / max(1, k)
                        val dn = SimpleDateFormat("EEE", ar); val pf = SimpleDateFormat("yyyy-MM-dd", Locale.US)
                        for (i in 1..k) {
                            val cx = xr + hw - 10 - cw * i
                            val name = runCatching { dn.format(pf.parse(tm.optString(i))!!) }.getOrDefault("")
                            val fy = y + heroH - 36
                            pen.text(name, cx, fy, cw, 8.5f, muted, align = Layout.Alignment.ALIGN_CENTER)
                            pen.text("${WX[codes.optInt(i)] ?: "🌡️"} ${fmt(mx.optDouble(i))}°", cx, fy + 13, cw, 10f, txt, pen.medium, Layout.Alignment.ALIGN_CENTER)
                        }
                    }
                }
                val xl = pad
                pen.tileBox(xl, y, hw, heroH)
                run {
                    val big = min(25f, heroH * .26f)
                    pen.text("🪙 ذهب عيار 21", xl + 10, y + 9, hw - 20, 10f, muted)
                    pen.text(fmt(gold(21)), xl + 10, y + 22, hw - 20, big, txt, pen.bold)
                    pen.chip(gChg, xl + 10, y + 25 + big * .1f)
                    var yy = y + 24 + big * 1.15f
                    if (yy + 12 < y + heroH) { pen.text("24: ${fmt(gold(24))}  ·  18: ${fmt(gold(18))}  ${s.currency}/جم", xl + 10, yy, hw - 20, 9.5f, muted); yy += 14 }
                    val sh = y + heroH - yy - 8
                    if (sh >= 14) pen.spark(gSeries, xl + 10, yy + 2, hw - 20, sh - 2)
                    else if (gSeries.size < 2 && yy + 12 < y + heroH) pen.text("الرسم البياني يظهر بعد يومين من التحديث", xl + 10, yy, hw - 20, 8.5f, muted)
                }
                y += heroH + gap

                // جدول الصلوات
                pen.tileBox(pad, y, inner, prH)
                run {
                    val cw = inner / PR.size
                    PR.forEachIndexed { i, (k, n) ->
                        val cx = W - pad - cw * (i + 1)
                        val on = next?.first == k
                        if (on) pen.round(cx + 3, y + 4, cw - 6, prH - 8, 10f, withA(acc, .92f))
                        val tc = if (on) onAcc else txt
                        pen.text(n, cx, y + 8, cw, 9.5f, if (on) onAcc else muted, if (on) pen.bold else pen.medium, Layout.Alignment.ALIGN_CENTER)
                        pen.text(t12(pr?.optString(k, "") ?: "—").replace(" ص", "").replace(" م", ""), cx, y + 22, cw, 12.5f, tc, pen.bold, Layout.Alignment.ALIGN_CENTER)
                    }
                }
                y += prH + gap

                // شريط العملات
                if (showFx) {
                    pen.tileBox(pad, y, inner, fxH)
                    val list = s.watch.take(if (W >= 300) 3 else 2)
                    val cw = inner / list.size
                    list.forEachIndexed { i, cc ->
                        val cx = W - pad - cw * (i + 1)
                        if (i > 0) cv.drawRect((cx + cw) * scale - scale / 2, (y + 9) * scale, (cx + cw) * scale + scale / 2, (y + fxH - 9) * scale, Paint().apply { color = withA(txt, .15f) })
                        pen.text("${FLAGS[cc] ?: ""} ${NAMES[cc] ?: cc}", cx + 8, y + 6, cw - 16, 9f, muted)
                        val val0 = smart(rate(cc))
                        pen.text(val0, cx + 8, y + 18, cw - 16, 13f, txt, pen.bold)
                        if (i == 0) {
                            val ch = change("f")
                            if (!ch.isNaN() && cw > 120) pen.chip(ch, cx + 8, y + 19, 8.5f)
                        }
                    }
                    y += fxH + gap
                }

                // مواد البناء
                if (matsOn) {
                    val mh = H - y - pad
                    if (mh >= 60) {
                        pen.tileBox(pad, y, inner, mh)
                        val mats = materials(c, d)
                        val official = mats.any { it.optString("src").isNotBlank() }
                        pen.text("🏗️ مواد البناء" + if (official) " · أسعار رسمية" else "", pad + 10, y + 8, inner - 20, 10.5f, acc, pen.bold)
                        val rowH = 19f
                        val rows = ((mh - 30) / rowH).toInt()
                        val cols = if (inner >= 330 && mats.size > rows) 2 else 1
                        val colW = (inner - 20 - (cols - 1) * 12) / cols
                        if (mats.isEmpty()) pen.text("أضف أسعار المواد من التطبيق ✎", pad + 10, y + 30, inner - 20, 10f, muted)
                        for (i in 0 until min(mats.size, rows * cols)) {
                            val mo = mats[i]
                            val col = i / rows; val r = i % rows
                            val rx = W - pad - 10 - colW - col * (colW + 12)
                            val ry = y + 28 + r * rowH
                            if (r % 2 == 0) pen.round(rx - 4, ry - 2, colW + 8, rowH - 1, 6f, withA(txt, .05f))
                            val price = "${fmt(mo.optDouble("price"), if (mo.optDouble("price") >= 1000) 0 else 2)} ${s.currency}"
                            val unit = mo.optString("unit")
                            val pw = pen.width(price, 10f, pen.bold) + 4
                            val dot = when (mo.optString("src")) { "bulletin" -> "◆ "; "daily" -> "● "; else -> "" }
                            pen.text(dot + mo.optString("name") + if (unit.isNotBlank() && colW > 200) " / $unit" else "", rx + pw + 6, ry + 1, colW - pw - 6, 10f, txt)
                            pen.text(price, rx, ry + 1, pw, 10f, txt, pen.bold, Layout.Alignment.ALIGN_OPPOSITE)
                        }
                    }
                }
            }

            v.setImageViewBitmap(R.id.bg, bmp)

            // ───── الكبسولة الحيّة: الصلاة القادمة + عدّاد ─────
            if (next != null) {
                v.setViewVisibility(R.id.pill, View.VISIBLE)
                v.setTextViewText(R.id.prName, "${next.second} ${dg(t12(next.third))} · بعد")
                v.setChronometer(R.id.prV, SystemClock.elapsedRealtime() + (next.fourth - System.currentTimeMillis()), null, true)
                v.setChronometerCountDown(R.id.prV, true)
            } else v.setViewVisibility(R.id.pill, View.GONE)
            v.setInt(R.id.pillBg, "setColorFilter", acc)
            v.setTextColor(R.id.prName, onAcc); v.setTextColor(R.id.prV, onAcc)
            v.setInt(R.id.refBg, "setColorFilter", if (light) Color.WHITE else Color.BLACK)
            v.setInt(R.id.refBg, "setImageAlpha", if (light) 200 else 70)
            v.setTextColor(R.id.refTx, txt)

            val open = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            v.setOnClickPendingIntent(R.id.root, open)
            val ref = PendingIntent.getBroadcast(c, 1, Intent(c, DashWidget::class.java).setAction(ACTION_REFRESH), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            v.setOnClickPendingIntent(R.id.btnRefresh, ref)

            m.updateAppWidget(id, v)
        }

        private data class Next(val first: String, val second: String, val third: String, val fourth: Long)

        private fun nextPrayer(pr: JSONObject?): Next? {
            if (pr == null) return null
            val now = Calendar.getInstance()
            fun at(t: String, addDay: Boolean) = Calendar.getInstance().apply {
                if (addDay) add(Calendar.DAY_OF_YEAR, 1)
                set(Calendar.HOUR_OF_DAY, t.take(2).toIntOrNull() ?: 0); set(Calendar.MINUTE, t.substring(3, 5).toIntOrNull() ?: 0)
                set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
            }
            for ((k, n) in PR) {
                val t = pr.optString(k, ""); if (t.length < 5) continue
                val cal = at(t, false)
                if (cal.after(now)) return Next(k, n, t.take(5), cal.timeInMillis)
            }
            val f = pr.optString("Fajr", ""); if (f.length < 5) return null
            return Next("Fajr", "الفجر", f.take(5), at(f, true).timeInMillis)
        }

        private fun materials(c: Context, d: JSONObject): List<JSONObject> {
            val arr: JSONArray = d.optJSONArray("mats") ?: runCatching { JSONArray(Data.prefs(c).getString("materials", null) ?: "[]") }.getOrDefault(JSONArray())
            val l = (0 until arr.length()).mapNotNull { arr.optJSONObject(it) }.filter { !it.optDouble("price", Double.NaN).isNaN() && !it.optBoolean("demo", false) }
            // متوسط الحديد والأسمنت أولاً، ثم نشرة الإسكان (طوب/رمل/زلط)، ثم باقي أنواع الحديد، ثم اليدوي
            return l.sortedBy {
                val src = it.optString("src")
                if (src == "daily" && Regex("متوسط|أسمنت").containsMatchIn(it.optString("name"))) 0 else if (src == "bulletin") 1 else if (src == "daily") 2 else 3
            }
        }

        private fun miniTile(p: Pen, x: Float, y: Float, w: Float, h: Float, icon: String, label: String, value: String, sub: String, chg: Double, ser: List<Double>) {
            p.tileBox(x, y, w, h)
            val big = minOf(21f, max(15f, h * .23f), w * .19f)
            p.text("$icon $label", x + 8, y + 7, w - 16, 9.5f, p.muted)
            p.text(value, x + 8, y + 21, w - 16, big, p.txt, p.bold)
            var yy = y + 23 + big * 1.2f
            if (!chg.isNaN() && yy + 14 < y + h) { p.chip(chg, x + 8, yy, 8.5f); yy += 18 }
            else if (sub.isNotBlank() && yy + 11 < y + h) { p.text(sub, x + 8, yy, w - 16, 8.5f, p.muted); yy += 13 }
            val sh = y + h - yy - 6
            if (sh >= 10) p.spark(ser, x + 8, yy, w - 16, sh)
        }

        private fun drawBackground(cv: Canvas, s: Data.Settings, k: Float, W: Float, H: Float, rad: Float, acc: Int) {
            val w = W * k; val h = H * k; val r = rad * k
            val rect = RectF(0f, 0f, w, h)
            val a = s.wOpacity.toFloat()
            val cols = intArrayOf(color(s.wBg[0], 0xFF0F2027.toInt()), color(s.wBg[1], 0xFF203A43.toInt()), color(s.wBg[2], 0xFF2C5364.toInt())).map { withA(it, a) }.toIntArray()
            val p = Paint(Paint.ANTI_ALIAS_FLAG)
            when (s.wStyle) {
                "solid" -> p.color = cols[0]
                "mesh" -> p.shader = LinearGradient(w, 0f, 0f, h, cols, floatArrayOf(0f, .5f, 1f), Shader.TileMode.CLAMP)
                else -> p.shader = LinearGradient(0f, 0f, w, h, cols, floatArrayOf(0f, .55f, 1f), Shader.TileMode.CLAMP)
            }
            cv.drawRoundRect(rect, r, r, p)
            cv.save()
            cv.clipPath(Path().apply { addRoundRect(rect, r, r, Path.Direction.CW) })
            if (s.wStyle == "mesh") {
                listOf(Triple(w * .85f, h * .15f, cols[2]), Triple(w * .15f, h * .9f, cols[1])).forEach { (x, y, col) ->
                    cv.drawCircle(x, y, w * .6f, Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = RadialGradient(x, y, w * .6f, withA(col, a * .9f), Color.TRANSPARENT, Shader.TileMode.CLAMP) })
                }
            }
            if (s.wGlow) {
                val gr = max(w, h) * .55f
                cv.drawCircle(w * .08f, 0f, gr, Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = RadialGradient(w * .08f, 0f, gr, withA(acc, .38f * max(a, .5f)), Color.TRANSPARENT, Shader.TileMode.CLAMP) })
                cv.drawCircle(w * .95f, h, gr * .8f, Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = RadialGradient(w * .95f, h, gr * .8f, withA(acc, .16f * max(a, .5f)), Color.TRANSPARENT, Shader.TileMode.CLAMP) })
            }
            cv.restore()
            cv.drawRoundRect(RectF(k / 2, k / 2, w - k / 2, h - k / 2), r, r, Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = k; color = Color.argb(if (a < .5f) 90 else 60, 255, 255, 255) })
        }
    }
}
