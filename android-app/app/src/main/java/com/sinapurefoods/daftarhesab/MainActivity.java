package com.sinapurefoods.daftarhesab;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
public class MainActivity extends Activity {
 @Override public void onCreate(Bundle state) { super.onCreate(state); WebView view=new WebView(this); WebSettings s=view.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true); view.setWebViewClient(new WebViewClient()); setContentView(view); view.loadUrl("file:///android_asset/index.html"); }
}
