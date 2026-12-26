package io.github.riververse.reader;

import android.content.Context;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/**
 * 首帧、慢网和恢复界面共用的原生封面，不读取网络图片，也不依赖 WebView 能够正常初始化。
 * 横屏、放大字体或输入法缩小屏幕时，按钮仍可滚动到达。
 */
final class ReadingCover extends ScrollView {
    private static final int PAPER = 0xfffbf9f2, INK = 0xff133c47, JADE = 0xff096b68;
    private final TextView title, hint;
    private final LinearLayout actions;

    ReadingCover(Context context, OnClickListener retry, OnClickListener home,
                 OnClickListener browser, OnClickListener update) {
        super(context);
        setFillViewport(true);
        setBackgroundColor(PAPER);
        setClickable(true);
        LinearLayout stack = new LinearLayout(context);
        stack.setOrientation(LinearLayout.VERTICAL);
        stack.setGravity(Gravity.CENTER);
        stack.setPadding(dp(25), dp(25), dp(25), dp(25));
        addView(stack, LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT);

        ImageView mark = new ImageView(context);
        mark.setImageResource(R.drawable.river_sail);
        GradientDrawable border = new GradientDrawable();
        border.setShape(GradientDrawable.OVAL);
        border.setColor(0xffeaeedd);
        mark.setBackground(border);
        mark.setClipToOutline(true);
        stack.addView(mark, dp(96), dp(96));
        TextView brand = text("RIVER", 12);
        brand.setLetterSpacing(.24f);
        brand.setTextColor(JADE);
        brand.setPadding(0, dp(18), 0, dp(8));
        stack.addView(brand);
        title = text("江河奔涌", 25);
        title.setTypeface(Typeface.SERIF, Typeface.BOLD);
        stack.addView(title);
        hint = text("正在打开读本…", 15);
        hint.setLineSpacing(dp(5), 1f);
        hint.setTextColor(0xff436665);
        hint.setAccessibilityLiveRegion(ACCESSIBILITY_LIVE_REGION_POLITE);
        hint.setPadding(0, dp(12), 0, dp(20));
        stack.addView(hint);

        actions = new LinearLayout(context);
        actions.setOrientation(LinearLayout.VERTICAL);
        actions.setGravity(Gravity.CENTER);
        actions.addView(button("重新加载", retry, true));
        actions.addView(button("回到快速阅读", home, false));
        actions.addView(button("在浏览器打开", browser, false));
        actions.addView(button("检查应用更新", update, false));
        actions.setVisibility(GONE);
        stack.addView(actions);
    }

    private int dp(int size) {
        return Math.round(size * getResources().getDisplayMetrics().density);
    }

    private TextView text(String label, int sp) {
        TextView text = new TextView(getContext());
        text.setText(label);
        text.setTextSize(sp);
        text.setTextColor(INK);
        text.setGravity(Gravity.CENTER);
        return text;
    }

    private Button button(String label, OnClickListener listener, boolean primary) {
        Button action = new Button(getContext(), null, android.R.attr.borderlessButtonStyle);
        action.setOnClickListener(listener);
        action.setText(label);
        action.setTextSize(16);
        action.setTextColor(primary ? PAPER : JADE);
        action.setMinHeight(dp(48));
        action.setMinWidth(dp(220));
        action.setLetterSpacing(0);
        if (primary) {
            GradientDrawable fill = new GradientDrawable();
            fill.setColor(JADE);
            fill.setCornerRadius(dp(10));
            action.setBackground(fill);
        }
        return action;
    }

    /** 展示纯加载态时只给一个状态提示。超过慢网阈值或失败后才出现恢复操作。 */
    void show(String heading, String status, boolean recovery) {
        title.setText(heading);
        hint.setText(status);
        actions.setVisibility(recovery ? VISIBLE : GONE);
        setVisibility(VISIBLE);
        scrollTo(0, 0);
    }
}