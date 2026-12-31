package io.github.riververse.reader;

import android.os.SystemClock;
import android.os.Trace;
import android.util.Log;
import android.view.MotionEvent;
import android.webkit.WebView;

/**
 * 只在显式性能包或离线调试包里做采集。标记统一使用开机单调时间，字段仅有固定事件和时间。
 * 常规包不打开网页调试、不采集正文、路由、设备标识、输入、授权数据或问答内容。
 */
final class ReaderTrace {
    private ReaderTrace() {}

    /** 调用者只传编译期已知的短事件名。可用系统跟踪核对主线程、合成与实际显示帧。 */
    static void mark(String name) {
        if (!ReaderBuild.MEASURE) return;
        long now = SystemClock.elapsedRealtimeNanos();
        Trace.beginSection("River/" + name);
        Trace.endSection();
        Log.i("RiverPerf", name + " " + now);
    }

    /**
     * 仅供专用离线性能样本的首课。源页面告知可点的另一档预设在视口中的比例坐标，
     * 校验命中范围后向当前 WebView 派发一次真实触摸序列。不向 JS 注入成绩或直接改参数。
     * 无可用按钮、视图离开前台或点击无反应都不能产生 probe_frame。
     */
    static void probe(WebView web) {
        if (!ReaderBuild.MEASURE || ReaderBuild.WEB_DEBUG || !ReaderBuild.ORIGIN.isEmpty()) return;
        final String find = "(function(){var root=document.querySelector('[data-page=today] .ra-presets,#today .rp-options');"
                + "if(!root)return null;var b=null,q=0,choices=root.querySelectorAll('button[aria-pressed=false]');"
                + "for(var i=0;i<choices.length;i++){var n=choices[i],v=n.dataset.val||n.textContent.replace(/ μs$/,'');"
                + "if(v==='18'||v==='19'){b=n;q=Number(v);if(q===19)break;}}"
                + "if(!b||b.disabled)return null;var r=b.getBoundingClientRect(),"
                + "x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;"
                + "if(document.elementFromPoint(x,y)!==b||x<0||y<0||x>=innerWidth||y>=innerHeight)return null;"
                + "performance.clearMarks('river-probe-start');performance.mark('river-probe-start');"
                + "return [Math.round(10000*x/innerWidth),Math.round(10000*y/innerHeight),q];})()";
        web.evaluateJavascript(find, point -> {
            if (point == null || !point.matches("\\[[0-9]{1,4},[0-9]{1,4},1[89]\\]") || !visible(web)) {
                mark("probe_miss");
                return;
            }
            String[] parts = point.substring(1,point.length()-1).split(",");
            float x = Integer.parseInt(parts[0]) * web.getWidth() / 10000f;
            float y = Integer.parseInt(parts[1]) * web.getHeight() / 10000f;
            long down = SystemClock.uptimeMillis();
            mark("probe_start");
            touch(web, down, x, y, MotionEvent.ACTION_DOWN);
            touch(web, down, x, y, MotionEvent.ACTION_UP);
            boolean high = "19".equals(parts[2]);
            String changed = "(function(){var r=document.querySelector('[data-page=today] .ra-instrument,#today .river-plate');"
                    + "if(!r)return false;var b=r.querySelector('button[aria-pressed=true]');"
                    + "if(!b||(b.dataset.val||b.textContent.replace(/ μs$/,''))!=='"+parts[2]+"')return false;"
                    + "var nodes=r.querySelectorAll('.ra-lag,.rp-window svg text'),visible=false;"
                    + "for(var i=0;i<nodes.length;i++){var n=nodes[i];if(n.getClientRects().length&&n.textContent==="
                    + (high ? "'1.0008°'" : "'0.9936°'") + ")visible=true;}if(!visible)return false;"
                    + "performance.clearMarks('river-probe-result');performance.mark('river-probe-result');return true;})()";
            check(web, changed, down);
        });
    }

    private static boolean visible(WebView web) {
        return web.isAttachedToWindow() && web.isShown() && web.hasWindowFocus();
    }

    private static void touch(WebView web, long down, float x, float y, int action) {
        MotionEvent event = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x, y, 0);
        event.setSource(android.view.InputDevice.SOURCE_TOUCHSCREEN);
        try { web.dispatchTouchEvent(event); } finally { event.recycle(); }
    }

    /** 验证改动后的数值、按键状态和合成器提交；屏幕实际呈现时刻仍以 FrameTimeline 为准。 */
    private static void check(WebView web, String changed, long down) {
        if (!visible(web)) return;
        web.evaluateJavascript(changed, ok -> {
            if (!visible(web)) return;
            if (!"true".equals(ok)) {
                if (SystemClock.uptimeMillis()-down < 1500) web.postOnAnimation(() -> check(web, changed, down));
                else mark("probe_miss");
                return;
            }
            mark("probe_changed");
            web.postVisualStateCallback(down, new WebView.VisualStateCallback() {
                @Override public void onComplete(long id) {
                    web.postOnAnimation(() -> {
                        if (visible(web)) mark("probe_frame");
                    });
                }
            });
        });
    }
}
