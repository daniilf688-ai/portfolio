package io.github.daniilf688.planner.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

public abstract class BasePlannerWidgetProvider extends AppWidgetProvider {

    protected abstract Class<?> providerClass();

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        WidgetRenderer.updateProvider(context, appWidgetManager, providerClass());
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        WidgetRenderer.updateProvider(context, appWidgetManager, providerClass());
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent != null ? intent.getAction() : null;
        if (WidgetRenderer.ACTION_TOGGLE_TASK.equals(action)) {
            String taskId = intent.getStringExtra(WidgetRenderer.EXTRA_TASK_ID);
            boolean done = intent.getBooleanExtra(WidgetRenderer.EXTRA_DONE, true);
            WidgetStore.applyToggle(context, taskId, done);
            WidgetRenderer.updateAll(context);
            return;
        }
        super.onReceive(context, intent);
        if (Intent.ACTION_DATE_CHANGED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
            || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            WidgetRenderer.updateAll(context);
        }
    }
}
