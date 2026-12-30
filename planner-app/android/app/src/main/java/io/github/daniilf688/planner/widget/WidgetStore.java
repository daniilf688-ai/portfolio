package io.github.daniilf688.planner.widget;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSArray;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Local cache for home-screen widgets + pending checkbox toggles made from widgets.
 * Lives only in private app SharedPreferences (no backup, no extra permissions).
 */
public final class WidgetStore {
    private static final String PREFS = "planner_widgets_cache";
    private static final String KEY_SNAPSHOT = "snapshot_json";
    private static final String KEY_PENDING = "pending_toggles_json";
    private static final Object LOCK = new Object();

    public static final String[] MONTHS_SHORT_RU = {"янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"};
    public static final String[] MONTHS_FULL_RU = {"января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"};
    public static final String[] DAYS_SHORT_RU = {"вс", "пн", "вт", "ср", "чт", "пт", "сб"};
    public static final String[] MONTHS_SHORT_EN = {"Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};
    public static final String[] DAYS_SHORT_EN = {"Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"};

    private WidgetStore() {}

    public static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static void saveSnapshot(Context context, JSONObject obj) {
        synchronized (LOCK) {
            prefs(context).edit().putString(KEY_SNAPSHOT, obj.toString()).apply();
        }
    }

    public static JSONObject getSnapshot(Context context) {
        synchronized (LOCK) {
            String raw = prefs(context).getString(KEY_SNAPSHOT, null);
            if (raw == null || raw.isEmpty()) return null;
            try {
                return new JSONObject(raw);
            } catch (JSONException e) {
                return null;
            }
        }
    }

    /**
     * Optimistically toggles task completion in widget cache and records desired state
     * so the web store applies it on next resume (idempotent: keyed by task id).
     */
    public static void applyToggle(Context context, String taskId, boolean desiredDone) {
        if (taskId == null || taskId.isEmpty()) return;
        synchronized (LOCK) {
            SharedPreferences sp = prefs(context);
            String raw = sp.getString(KEY_SNAPSHOT, null);
            try {
                if (raw != null) {
                    JSONObject snap = new JSONObject(raw);
                    JSONArray tasks = snap.optJSONArray("tasks");
                    if (tasks != null) {
                        for (int i = 0; i < tasks.length(); i++) {
                            JSONObject t = tasks.optJSONObject(i);
                            if (t != null && taskId.equals(t.optString("id"))) {
                                t.put("done", desiredDone);
                            }
                        }
                    }
                    sp.edit()
                        .putString(KEY_SNAPSHOT, snap.toString())
                        .putString(KEY_PENDING, mergePending(sp.getString(KEY_PENDING, null), taskId, desiredDone))
                        .commit();
                }
            } catch (JSONException ignored) {
            }
        }
    }

    private static String mergePending(String existing, String taskId, boolean desiredDone) throws JSONException {
        JSONObject obj = existing != null ? new JSONObject(existing) : new JSONObject();
        obj.put(taskId, desiredDone);
        return obj.toString();
    }

    public static JSArray drainPendingActions(Context context) {
        synchronized (LOCK) {
            SharedPreferences sp = prefs(context);
            String raw = sp.getString(KEY_PENDING, null);
            sp.edit().remove(KEY_PENDING).commit();
            JSArray result = new JSArray();
            if (raw == null || raw.isEmpty()) return result;
            try {
                JSONObject obj = new JSONObject(raw);
                JSONArray names = obj.names();
                if (names == null) return result;
                for (int i = 0; i < names.length(); i++) {
                    String id = names.getString(i);
                    JSObjectHolder holder = new JSObjectHolder(id, obj.optBoolean(id, false));
                    result.put(holder.toJson());
                }
            } catch (JSONException ignored) {
            }
            return result;
        }
    }

    private static final class JSObjectHolder {
        final String id;
        final boolean done;
        JSObjectHolder(String id, boolean done) { this.id = id; this.done = done; }
        JSONObject toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("id", id);
                o.put("done", done);
            } catch (JSONException ignored) {}
            return o;
        }
    }

    public static void clearAll(Context context) {
        synchronized (LOCK) {
            prefs(context).edit().remove(KEY_SNAPSHOT).remove(KEY_PENDING).apply();
        }
    }

    // ---------- Derived data for rendering ----------

    public static String todayIso() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    public static String currentHm() {
        return new SimpleDateFormat("HH:mm", Locale.US).format(new Date());
    }

    public static Calendar todayCalendar() {
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c;
    }

    public static int daysLeftInMonth() {
        Calendar c = todayCalendar();
        return Math.max(1, c.getActualMaximum(Calendar.DAY_OF_MONTH) - c.get(Calendar.DAY_OF_MONTH) + 1);
    }

    public static String fmtDayHeader(Calendar c, boolean ru) {
        if (ru) {
            return DAYS_SHORT_RU[c.get(Calendar.DAY_OF_WEEK) - 1] + ", " + c.get(Calendar.DAY_OF_MONTH) + " " + MONTHS_FULL_RU[c.get(Calendar.MONTH)];
        }
        return DAYS_SHORT_EN[c.get(Calendar.DAY_OF_WEEK) - 1] + ", " + MONTHS_SHORT_EN[c.get(Calendar.MONTH)] + " " + c.get(Calendar.DAY_OF_MONTH);
    }

    public static String fmtMonthShort(Calendar c, boolean ru) {
        return (ru ? MONTHS_SHORT_RU : MONTHS_SHORT_EN)[c.get(Calendar.MONTH)];
    }

    public static String fmtMoney(long amount, String symbol) {
        String formatted = String.format(Locale.US, "%,d", Math.abs(amount)).replace(',', ' ');
        String sign = amount < 0 ? "−" : "";
        return sign + formatted + " " + symbol;
    }

    public static final class TaskItem {
        public final String id;
        public final String title;
        public final String date;
        public final String time;
        public boolean done;
        public final String priority;
        public final boolean overdue;

        TaskItem(JSONObject o, String todayIso) {
            this.id = o.optString("id", "");
            this.title = o.optString("title", "");
            this.date = o.optString("date", "");
            this.time = o.optString("time", "");
            this.done = o.optBoolean("done", false);
            this.priority = o.optString("priority", "medium");
            this.overdue = !this.done && !date.isEmpty() && date.compareTo(todayIso) < 0;
        }
    }

    public static final class TodaySummary {
        public final List<TaskItem> display = new ArrayList<>();
        public final List<TaskItem> todayIncomplete = new ArrayList<>();
        public int doneToday = 0;
        public int totalToday = 0;
        public int overdueCount = 0;
    }

    private static int priorityRank(String p) {
        if ("high".equals(p)) return 0;
        if ("low".equals(p)) return 2;
        return 1;
    }

    public static TodaySummary summarizeToday(JSONObject snapshot) {
        TodaySummary s = new TodaySummary();
        if (snapshot == null) return s;
        String todayIso = todayIso();
        JSONArray arr = snapshot.optJSONArray("tasks");
        if (arr == null) return s;

        List<TaskItem> overdue = new ArrayList<>();
        List<TaskItem> todayDone = new ArrayList<>();
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            String date = o.optString("date", "");
            TaskItem t = new TaskItem(o, todayIso);
            if (date.equals(todayIso)) {
                s.totalToday++;
                if (t.done) {
                    s.doneToday++;
                    todayDone.add(t);
                } else {
                    s.todayIncomplete.add(t);
                }
            } else if (t.overdue) {
                overdue.add(t);
            }
        }

        Comparator<TaskItem> byTimeThenPriority = (a, b) -> {
            boolean ah = a.time != null && a.time.length() >= 4;
            boolean bh = b.time != null && b.time.length() >= 4;
            if (ah != bh) return ah ? -1 : 1;
            if (ah) {
                int c = a.time.compareTo(b.time);
                if (c != 0) return c;
            }
            int pr = priorityRank(a.priority) - priorityRank(b.priority);
            if (pr != 0) return pr;
            return a.title.compareToIgnoreCase(b.title);
        };
        Comparator<TaskItem> byDateThenTime = (a, b) -> {
            int c = a.date.compareTo(b.date);
            return c != 0 ? c : byTimeThenPriority.compare(a, b);
        };

        Collections.sort(overdue, byDateThenTime);
        Collections.sort(s.todayIncomplete, byTimeThenPriority);
        Collections.sort(todayDone, byTimeThenPriority);

        s.overdueCount = overdue.size();
        // Show up to 3 overdue items at the top so they are not forgotten, then today's tasks
        for (int i = 0; i < overdue.size() && i < 3; i++) s.display.add(overdue.get(i));
        s.display.addAll(s.todayIncomplete);
        s.display.addAll(todayDone);
        return s;
    }

    /** Next upcoming timed task later today, or earliest incomplete today task. */
    public static TaskItem nextTask(TodaySummary s) {
        String nowHm = currentHm();
        for (TaskItem t : s.todayIncomplete) {
            if (t.time != null && t.time.compareTo(nowHm) >= 0) return t;
        }
        return s.todayIncomplete.isEmpty() ? null : s.todayIncomplete.get(0);
    }

}
