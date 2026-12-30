package io.github.daniilf688.planner.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Paint;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import io.github.daniilf688.planner.MainActivity;
import io.github.daniilf688.planner.R;
import java.util.Calendar;
import org.json.JSONObject;

/** Builds RemoteViews for the three home-screen widgets. */
public final class WidgetRenderer {
    public static final String ACTION_TOGGLE_TASK = "io.github.daniilf688.planner.action.TOGGLE_WIDGET_TASK";
    public static final String EXTRA_TASK_ID = "task_id";
    public static final String EXTRA_DONE = "done";
    public static final String EXTRA_WIDGET_ROUTE = "widget_route";

    private static final int REQ_OPEN_TODAY = 1101;
    private static final int REQ_NEW_TASK = 1102;
    private static final int REQ_OPEN_FINANCE = 1103;

    private WidgetRenderer() {}

    public static void updateAll(Context context) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        updateProvider(context, mgr, TodayWidgetProvider.class);
        updateProvider(context, mgr, FinanceWidgetProvider.class);
        updateProvider(context, mgr, MiniDayWidgetProvider.class);
    }

    public static void updateProvider(Context context, AppWidgetManager mgr, Class<?> providerClass) {
        int[] ids = mgr.getAppWidgetIds(new ComponentName(context, providerClass));
        if (ids == null || ids.length == 0) return;
        JSONObject snap = WidgetStore.getSnapshot(context);
        for (int id : ids) {
            RemoteViews rv;
            if (providerClass == TodayWidgetProvider.class) {
                rv = buildToday(context, mgr.getAppWidgetOptions(id), snap);
            } else if (providerClass == FinanceWidgetProvider.class) {
                rv = buildFinance(context, snap);
            } else {
                rv = buildMini(context, snap);
            }
            mgr.updateAppWidget(id, rv);
        }
    }

    private static boolean isDark(Context context, JSONObject snap) {
        String theme = snap != null ? snap.optString("theme", "system") : "system";
        if ("dark".equals(theme)) return true;
        if ("light".equals(theme)) return false;
        int mode = context.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    private static PendingIntent openRoutePi(Context context, int reqCode, String route) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(Intent.ACTION_VIEW);
        intent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra(EXTRA_WIDGET_ROUTE, route);
        return PendingIntent.getActivity(context, reqCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent toggleTaskPi(Context context, String taskId, boolean nextDone) {
        Intent intent = new Intent(context, TodayWidgetProvider.class);
        intent.setAction(ACTION_TOGGLE_TASK);
        intent.setData(Uri.parse("plannerwidget://toggle/" + Uri.encode(taskId)));
        intent.putExtra(EXTRA_TASK_ID, taskId);
        intent.putExtra(EXTRA_DONE, nextDone);
        return PendingIntent.getBroadcast(context, taskId.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static String L(boolean ru, String ruText, String enText) {
        return ru ? ruText : enText;
    }

    // ---------------- Today (4x2 resizable) ----------------

    private static RemoteViews buildToday(Context context, Bundle opts, JSONObject snap) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_today);
        boolean ru = snap == null || !"en".equals(snap.optString("lang", "ru"));
        boolean dark = isDark(context, snap);

        int bgRes = dark ? R.drawable.widget_bg_dark : R.drawable.widget_bg_light;
        int pillRes = dark ? R.drawable.widget_pill_dark : R.drawable.widget_pill_light;
        int cTitle = dark ? 0xFFF4F6FB : 0xFF151B2B;
        int cText = dark ? 0xFFE7ECF7 : 0xFF232B3E;
        int cMuted = dark ? 0xFF9AA6BC : 0xFF667085;
        int cAccent = dark ? 0xFF8FB0FF : 0xFF2743D6;
        int cDanger = dark ? 0xFFFF7A7A : 0xFFD92D20;

        rv.setInt(R.id.widget_root, "setBackgroundResource", bgRes);
        rv.setTextColor(R.id.tv_title, cTitle);
        rv.setTextColor(R.id.tv_count, cAccent);
        rv.setInt(R.id.tv_count, "setBackgroundResource", pillRes);
        rv.setTextColor(R.id.tv_footer, cMuted);
        rv.setOnClickPendingIntent(R.id.widget_root, openRoutePi(context, REQ_OPEN_TODAY, "/"));
        rv.setOnClickPendingIntent(R.id.btn_add, openRoutePi(context, REQ_NEW_TASK, "/?new=1"));

        Calendar cal = WidgetStore.todayCalendar();
        rv.setTextViewText(R.id.tv_title, L(ru, "Сегодня · ", "Today · ") + WidgetStore.fmtDayHeader(cal, ru));

        int minHeightDp = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 150) : 150;

        if (snap == null) {
            rv.setTextViewText(R.id.tv_count, "—");
            rv.setProgressBar(R.id.progress_day, 100, 0, false);
            rv.removeAllViews(R.id.tasks_container);
            rv.setViewVisibility(R.id.tv_footer, View.VISIBLE);
            rv.setTextViewText(R.id.tv_footer, L(ru, "Откройте «Мой Планер», чтобы загрузить задачи", "Open Planner to load tasks"));
            return rv;
        }

        WidgetStore.TodaySummary s = WidgetStore.summarizeToday(snap);
        rv.setTextViewText(R.id.tv_count, s.doneToday + "/" + s.totalToday);
        int pct = s.totalToday > 0 ? Math.round(s.doneToday * 100f / s.totalToday) : 0;
        rv.setProgressBar(R.id.progress_day, 100, pct, false);

        boolean showFooter = minHeightDp >= 140;
        int baseOverhead = showFooter ? 96 : 78;
        int rowHeight = 32;
        int maxRows = Math.max(1, Math.min(9, (minHeightDp - baseOverhead) / rowHeight));

        rv.removeAllViews(R.id.tasks_container);
        int shown = Math.min(maxRows, s.display.size());
        for (int i = 0; i < shown; i++) {
            WidgetStore.TaskItem t = s.display.get(i);
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_task_row);
            row.setImageViewResource(R.id.row_check, t.done ? R.drawable.ic_widget_check_done : R.drawable.ic_widget_check_todo);
            row.setInt(R.id.row_check, "setBackgroundResource", android.R.color.transparent);
            row.setOnClickPendingIntent(R.id.row_check, toggleTaskPi(context, t.id, !t.done));
            row.setOnClickPendingIntent(R.id.row_root, openRoutePi(context, REQ_OPEN_TODAY, "/"));

            String timeText = (t.time != null && t.time.length() >= 4) ? t.time.substring(0, 5) : "•";
            if (t.overdue && (t.time == null || t.time.length() < 4)) timeText = "!";
            row.setTextViewText(R.id.row_time, timeText);
            row.setTextColor(R.id.row_time, t.overdue ? cDanger : cMuted);

            row.setTextViewText(R.id.row_title, t.title);
            row.setTextColor(R.id.row_title, t.done ? cMuted : cText);
            int baseFlags = Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG;
            row.setInt(R.id.row_title, "setPaintFlags", t.done ? (baseFlags | Paint.STRIKE_THRU_TEXT_FLAG) : baseFlags);

            rv.addView(R.id.tasks_container, row);
        }

        int remaining = s.display.size() - shown;
        if (showFooter) {
            String footer;
            if (s.totalToday == 0 && s.overdueCount == 0) {
                footer = L(ru, "На сегодня задач нет — нажмите +", "No tasks for today — tap +");
            } else if (remaining > 0) {
                footer = L(ru, "Ещё " + remaining + " · ", "Show " + remaining + " more · ")
                    + (s.overdueCount > 0 ? L(ru, "просрочено " + s.overdueCount + " · ", s.overdueCount + " overdue · ") : "")
                    + L(ru, "открыть", "open");
            } else if (s.overdueCount > 0) {
                footer = L(ru, "Просрочено: " + s.overdueCount + " · нажмите, чтобы открыть", "Overdue: " + s.overdueCount + " · tap to open");
            } else if (s.totalToday > 0 && s.doneToday == s.totalToday) {
                footer = L(ru, "Все задачи на сегодня выполнены ✓", "All tasks for today are done ✓");
            } else {
                footer = L(ru, "Нажмите на задачу, чтобы открыть планер", "Tap a task to open Planner");
            }
            rv.setViewVisibility(R.id.tv_footer, View.VISIBLE);
            rv.setTextViewText(R.id.tv_footer, footer);
        } else {
            rv.setViewVisibility(R.id.tv_footer, View.GONE);
        }

        return rv;
    }

    // ---------------- Finance (2x2 resizable) ----------------

    private static RemoteViews buildFinance(Context context, JSONObject snap) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_finance);
        boolean ru = snap == null || !"en".equals(snap.optString("lang", "ru"));
        boolean dark = isDark(context, snap);

        int bgRes = dark ? R.drawable.widget_bg_dark : R.drawable.widget_bg_light;
        int cTitle = dark ? 0xFFC4CDDD : 0xFF667085;
        int cText = dark ? 0xFFE7ECF7 : 0xFF232B3E;
        int cMuted = dark ? 0xFF9AA6BC : 0xFF667085;
        int cAccent = dark ? 0xFF8FB0FF : 0xFF2743D6;
        int cPos = dark ? 0xFF3DDC97 : 0xFF138A63;
        int cNeg = dark ? 0xFFFF7A7A : 0xFFD92D20;

        rv.setInt(R.id.widget_root, "setBackgroundResource", bgRes);
        rv.setOnClickPendingIntent(R.id.widget_root, openRoutePi(context, REQ_OPEN_FINANCE, "/finance"));
        rv.setTextColor(R.id.tv_title, cTitle);
        rv.setTextColor(R.id.tv_daily, cMuted);
        rv.setTextColor(R.id.tv_balance, cText);
        rv.setTextColor(R.id.tv_hint, cAccent);
        rv.setTextViewText(R.id.tv_title, L(ru, "Можно потратить", "Safe to spend"));

        if (snap == null) {
            rv.setTextViewText(R.id.tv_available, "—");
            rv.setTextColor(R.id.tv_available, cMuted);
            rv.setTextViewText(R.id.tv_daily, L(ru, "Откройте «Мой Планер»", "Open Planner app"));
            rv.setProgressBar(R.id.progress_fin, 100, 0, false);
            rv.setViewVisibility(R.id.progress_fin, View.GONE);
            rv.setViewVisibility(R.id.tv_balance, View.GONE);
            rv.setTextViewText(R.id.tv_hint, L(ru, "Нажмите, чтобы открыть →", "Tap to open →"));
            return rv;
        }

        JSONObject fin = snap.optJSONObject("finance");
        String symbol = snap.optString("currency", "₽");
        long available = fin != null ? fin.optLong("available", 0) : 0;
        long balance = fin != null ? fin.optLong("balance", 0) : 0;
        long income = fin != null ? fin.optLong("income", 0) : 0;
        long spent = fin != null ? fin.optLong("spent", 0) : 0;
        boolean hasPlan = fin != null && fin.optBoolean("hasPlan", false);
        boolean over = available < 0;

        rv.setTextViewText(R.id.tv_available, WidgetStore.fmtMoney(available, symbol));
        rv.setTextColor(R.id.tv_available, over ? cNeg : cPos);

        int daysLeft = WidgetStore.daysLeftInMonth();
        if (over) {
            rv.setTextViewText(R.id.tv_daily, L(ru, "План превышен · ", "Over budget · ") + daysLeft + " " + L(ru, "дн. осталось", "days left"));
        } else {
            long daily = daysLeft > 0 ? available / daysLeft : 0;
            rv.setTextViewText(R.id.tv_daily, "≈ " + WidgetStore.fmtMoney(daily, symbol) + L(ru, "/день · ", "/day · ") + daysLeft + " " + L(ru, "дн.", "d"));
        }

        int spentPct = income > 0 ? Math.min(100, Math.round(spent * 100f / income)) : (spent > 0 ? 100 : 0);
        rv.setViewVisibility(R.id.progress_fin, View.VISIBLE);
        rv.setProgressBar(R.id.progress_fin, 100, spentPct, false);

        String balPrefix = L(ru, "Баланс: ", "Balance: ") + (balance >= 0 ? "+" : "");
        rv.setViewVisibility(R.id.tv_balance, View.VISIBLE);
        rv.setTextViewText(R.id.tv_balance, balPrefix + WidgetStore.fmtMoney(balance, symbol));

        rv.setTextViewText(R.id.tv_hint, hasPlan
            ? L(ru, "Финансы и бюджеты →", "Finance & budgets →")
            : L(ru, "Настройте бюджеты в приложении →", "Set budgets in the app →"));

        return rv;
    }

    // ---------------- Mini day strip (4x1) ----------------

    private static RemoteViews buildMini(Context context, JSONObject snap) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_mini);
        boolean ru = snap == null || !"en".equals(snap.optString("lang", "ru"));
        boolean dark = isDark(context, snap);

        int bgRes = dark ? R.drawable.widget_bg_dark : R.drawable.widget_bg_light;
        int cTitle = dark ? 0xFFF4F6FB : 0xFF151B2B;
        int cMuted = dark ? 0xFF9AA6BC : 0xFF667085;
        int cAccent = dark ? 0xFF8FB0FF : 0xFF2743D6;

        Calendar cal = WidgetStore.todayCalendar();
        rv.setInt(R.id.widget_root, "setBackgroundResource", bgRes);
        rv.setOnClickPendingIntent(R.id.widget_root, openRoutePi(context, REQ_OPEN_TODAY, "/"));
        rv.setOnClickPendingIntent(R.id.btn_add, openRoutePi(context, REQ_NEW_TASK, "/?new=1"));

        rv.setTextViewText(R.id.tv_day_num, String.valueOf(cal.get(Calendar.DAY_OF_MONTH)));
        rv.setTextColor(R.id.tv_day_num, cTitle);
        rv.setTextViewText(R.id.tv_date_sub, DAYS_LABEL(ru, cal) + " · " + WidgetStore.fmtMonthShort(cal, ru));
        rv.setTextColor(R.id.tv_date_sub, cMuted);
        rv.setTextColor(R.id.tv_done_label, cTitle);
        rv.setTextColor(R.id.tv_next_label, cMuted);

        if (snap == null) {
            rv.setTextViewText(R.id.tv_done_label, L(ru, "Мой Планер", "My Planner"));
            rv.setTextViewText(R.id.tv_next_label, L(ru, "Откройте приложение для загрузки", "Open app to sync widgets"));
            rv.setProgressBar(R.id.progress_mini, 100, 0, false);
            return rv;
        }

        WidgetStore.TodaySummary s = WidgetStore.summarizeToday(snap);
        int pct = s.totalToday > 0 ? Math.round(s.doneToday * 100f / s.totalToday) : 0;
        rv.setProgressBar(R.id.progress_mini, 100, pct, false);

        if (s.totalToday == 0) {
            rv.setTextViewText(R.id.tv_done_label, L(ru, "Задач на сегодня нет", "No tasks today"));
        } else {
            rv.setTextViewText(R.id.tv_done_label, L(ru, "Сделано " + s.doneToday + " из " + s.totalToday, "Done " + s.doneToday + " of " + s.totalToday));
        }

        WidgetStore.TaskItem next = WidgetStore.nextTask(s);
        if (next != null) {
            String prefix = (next.time != null && next.time.length() >= 4) ? next.time.substring(0, 5) + " · " : "";
            rv.setTextViewText(R.id.tv_next_label, prefix + next.title);
        } else if (s.totalToday > 0) {
            rv.setTextViewText(R.id.tv_next_label, L(ru, "Все задачи выполнены ✓", "All tasks done ✓"));
            rv.setTextColor(R.id.tv_next_label, cAccent);
        } else {
            rv.setTextViewText(R.id.tv_next_label, L(ru, "Нажмите +, чтобы добавить задачу", "Tap + to add a task"));
        }

        return rv;
    }

    private static String DAYS_LABEL(boolean ru, Calendar cal) {
        return (ru ? WidgetStore.DAYS_SHORT_RU : WidgetStore.DAYS_SHORT_EN)[cal.get(Calendar.DAY_OF_WEEK) - 1];
    }
}
