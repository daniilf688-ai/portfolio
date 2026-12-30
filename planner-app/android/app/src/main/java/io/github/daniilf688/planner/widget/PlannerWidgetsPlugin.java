package io.github.daniilf688.planner.widget;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

@CapacitorPlugin(name = "PlannerWidgets")
public class PlannerWidgetsPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String payload = call.getString("payload");
        if (payload == null || payload.length() == 0) {
            call.reject("payload is required");
            return;
        }
        try {
            JSONObject obj = new JSONObject(payload);
            WidgetStore.saveSnapshot(getContext(), obj);
            WidgetRenderer.updateAll(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("Invalid widget payload", e);
        }
    }

    @PluginMethod
    public void drainActions(PluginCall call) {
        try {
            JSArray arr = WidgetStore.drainPendingActions(getContext());
            JSObject ret = new JSObject();
            ret.put("actions", arr);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to drain widget actions", e);
        }
    }

    @PluginMethod
    public void clear(PluginCall call) {
        try {
            WidgetStore.clearAll(getContext());
            WidgetRenderer.updateAll(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to clear widget snapshot", e);
        }
    }
}
