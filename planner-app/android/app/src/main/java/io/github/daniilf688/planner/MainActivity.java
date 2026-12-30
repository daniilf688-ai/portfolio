package io.github.daniilf688.planner;

import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import io.github.daniilf688.planner.widget.PlannerWidgetsPlugin;
import io.github.daniilf688.planner.widget.WidgetRenderer;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PlannerWidgetsPlugin.class);
        super.onCreate(savedInstanceState);
        boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        if (!debuggable) {
            WebView.setWebContentsDebuggingEnabled(false);
        }
        handleWidgetRoute(getIntent());
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleWidgetRoute(intent);
    }

    private void handleWidgetRoute(Intent intent) {
        if (intent == null || bridge == null || bridge.getWebView() == null) return;
        final String route = intent.getStringExtra(WidgetRenderer.EXTRA_WIDGET_ROUTE);
        if (route == null || route.isEmpty()) return;
        if (!route.matches("^/[a-zA-Z0-9/?=_&%-]*$")) return;
        intent.removeExtra(WidgetRenderer.EXTRA_WIDGET_ROUTE);

        String base = bridge.getServerUrl();
        if (base == null || base.isEmpty()) return;
        if (base.endsWith("/")) base = base.substring(0, base.length() - 1);
        final String targetUrl = base + "/#" + route;

        bridge.getWebView().post(() -> {
            if (bridge != null && bridge.getWebView() != null) {
                bridge.getWebView().loadUrl(targetUrl);
            }
        });
    }
}
