package online.welivequran.maqraa;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Registered before the bridge starts so the page always finds it.
        registerPlugin(MaqraaNativePlugin.class);
        super.onCreate(savedInstanceState);

        // Viewport: Android's WebView defaults to a WIDE viewport, which ignores the
        // page's <meta name="viewport" content="width=device-width,..."> and lays the
        // portal out at ~980 CSS px (desktop width), clipped to one side. Enabling
        // useWideViewPort makes the WebView honour the meta tag, so the page uses the
        // device width exactly as it does in Chrome.
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            WebSettings settings = webView.getSettings();
            settings.setUseWideViewPort(true);
            settings.setLoadWithOverviewMode(false);
            // Pinch-to-zoom: the WebView defaults to zoom disabled, which kills the
            // two-finger gesture inside the app even though the page allows it. Keep the
            // built-in controls on for the gesture, but hide the +/- overlay buttons.
            settings.setSupportZoom(true);
            settings.setBuiltInZoomControls(true);
            settings.setDisplayZoomControls(false);
            webView.setInitialScale(0);
        }

        // Back button: walk the web history first, leave the app only from the first page.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv != null && wv.canGoBack()) {
                    wv.goBack();
                } else {
                    moveTaskToBack(true);
                }
            }
        });
    }

    /** The wird reminder opens the app straight onto today's portion. */
    private void handleDeeplink(Intent intent) {
        try {
            if (intent == null) return;
            String url = intent.getStringExtra("maqraa_deeplink");
            if (url == null || url.length() == 0) return;
            intent.removeExtra("maqraa_deeplink");
            WebView wv = getBridge() != null ? getBridge().getWebView() : null;
            if (wv != null) wv.loadUrl(url);
        } catch (Throwable ignored) { }
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleDeeplink(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        handleDeeplink(getIntent());
    }
}
