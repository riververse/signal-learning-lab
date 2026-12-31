package io.github.riververse.reader;

import android.app.Activity;
import android.app.Dialog;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * 应用版本检查专用面板。只接收本机产生的标题、发布说明和固定操作，
 * 不渲染 HTML 或可点击的远端链接。字号跟随系统，大字号和横屏可上下滚动。
 */
final class UpdatePanel extends Dialog {
    private final LinearLayout body;
    private final int paper, ink, dim, accent, fill;

    UpdatePanel(Activity activity, boolean dark, String title) {
        super(activity, dark ? android.R.style.Theme_Material_Dialog_Alert
                : android.R.style.Theme_Material_Light_Dialog_Alert);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        setTitle(title);
        paper = activity.getColor(dark ? R.color.night_paper : R.color.paper);
        accent = activity.getColor(dark ? R.color.night_accent : R.color.river_accent);
        ink = dark ? 0xfff2f5fd : 0xff14171e;
        dim = dark ? 0xffb9c4db : 0xff515d72;
        fill = dark ? 0xff242d3e : 0xffedf3ff;

        ScrollView scroll = new ScrollView(getContext());
        scroll.setBackground(shape(paper, 24));
        scroll.setClipToOutline(true);
        body = new LinearLayout(getContext());
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(22), dp(20), dp(22), dp(18));
        scroll.addView(body, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        setContentView(scroll);
        setCanceledOnTouchOutside(true);
        Window window = getWindow();
        if (window != null) {
            window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            window.setDimAmount(.36f);
            window.setGravity(Gravity.CENTER);
        }
        String channel = ReaderBuild.ISOLATED ? "应用更新  ·  仅本机演示" : "应用更新  ·  正式版";
        line(channel, 14, accent, 0);
        TextView heading = line(title, 23, ink, 8);
        heading.setTypeface(Typeface.DEFAULT_BOLD);
    }

    /** 横竖屏使用系统自适应对话框宽度。内容区始终按自然行高排版。 */
    @Override protected void onStart() {
        super.onStart();
        Window window = getWindow();
        if (window != null) {
            int width = getContext().getResources().getDisplayMetrics().widthPixels;
            window.setLayout(Math.min(dp(448), Math.max(dp(216), width - dp(32))),
                    WindowManager.LayoutParams.WRAP_CONTENT);
        }
    }

    private int dp(int value) {
        return Math.round(value * getContext().getResources().getDisplayMetrics().density);
    }

    private GradientDrawable shape(int tint, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(tint);
        shape.setCornerRadius(dp(radius));
        return shape;
    }

    private void add(View child, int spacing) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(spacing);
        body.addView(child, params);
    }

    private TextView line(String text, int size, int color, int spacing) {
        TextView item = new TextView(getContext());
        item.setTextColor(color);
        item.setTextSize(size);
        item.setText(text);
        item.setLineSpacing(dp(2), 1.15f);
        add(item, spacing);
        return item;
    }

    void detail(String text) { line(text, 15, dim, 9); }
    void notice(String text) { line(text, 16, ink, 12); }

    /** 主操作、次操作均单列整行显示，避免系统三按钮布局在窄屏压缩汉字。 */
    Button action(String label, boolean primary, Runnable next) {
        Button button = new Button(getContext());
        button.setAllCaps(false);
        button.setMinHeight(dp(48));
        button.setPadding(dp(13), dp(10), dp(13), dp(10));
        button.setSingleLine(false);
        button.setTextSize(16);
        button.setText(label);
        button.setTextColor(primary ? paper : accent);
        GradientDrawable bg = shape(primary ? accent : fill, 17);
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(0x282252c4), bg, null));
        button.setStateListAnimator(null);
        button.setOnClickListener(v -> {
            dismiss();
            if (next != null) next.run();
        });
        add(button, primary ? 19 : 10);
        return button;
    }

    /** 校验值与测试情景均属辅助信息，读者点展开后再创建需要的视图。 */
    void more(String label, Runnable reveal) {
        Button button = action(label, false, null);
        button.setBackgroundResource(android.R.drawable.list_selector_background);
        button.setTextColor(dim);
        button.setTextSize(14);
        button.setOnClickListener(v -> {
            button.setVisibility(View.GONE);
            int first = body.getChildCount();
            reveal.run();
            View child = body.getChildAt(first);
            if (child != null) {
                child.setFocusableInTouchMode(true);
                child.requestFocus();
                child.sendAccessibilityEvent(android.view.accessibility.AccessibilityEvent.TYPE_VIEW_FOCUSED);
            }
        });
    }

    void digest(String hash) {
        detail("发布清单提供的 SHA-256，供下载后手动比对。");
        line(hash, 13, dim, 6).setTextIsSelectable(true);
    }
}
