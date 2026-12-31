package io.github.riververse.reader;

import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 仅读取工程日报约定的静态模板，不执行脚本。识别不了的格式按尚未发布处理。 */
final class IssueCheck {
    private static final Pattern INVISIBLE = Pattern.compile("(?is)<!--.*?-->|<(script|style|template)\\b[^>]*>.*?</\\1\\s*>");
    private static final Pattern PART = Pattern.compile("(?i)<(meta|article|/article|/html)\\b[^>]*>");
    private static final Pattern ATTRIBUTE = Pattern.compile("(?i)\\s+(name|content|id|class)\\s*=\\s*(['\"])(.*?)\\2");

    private IssueCheck() {}

    private static String field(String tag, String key) {
        Matcher attributes = ATTRIBUTE.matcher(tag);
        while (attributes.find()) if (attributes.group(1).equalsIgnoreCase(key)) return attributes.group(3);
        return "";
    }

    /** 只统计唯一且非空的完整正文。返回每栏真实篇数，缺栏、错期或文件不完整均返回零。 */
    static int pairs(String html, String date) {
        if (html == null || html.length() > 256 * 1024 || !ReminderKind.validDate(date)) return 0;
        String page = INVISIBLE.matcher(html).replaceAll("").trim();
        boolean dated = false;
        int dev = 0, embedded = 0, start = -1;
        Set<String> ids = new HashSet<>();
        Matcher part = PART.matcher(page);
        while (part.find()) {
            String kind = part.group(1);
            if ("meta".equalsIgnoreCase(kind)) {
                if (!"river-issue".equals(field(part.group(), "name"))) continue;
                if (dated || !date.equals(field(part.group(), "content"))) return 0;
                dated = true;
            } else if ("article".equalsIgnoreCase(kind)) {
                String id = field(part.group(), "id");
                if (!dated || start >= 0 || !id.matches("story-[0-9]+") || !ids.add(id)) return 0;
                String section = field(part.group(), "class");
                if ("dev".equals(section)) dev++;
                else if ("embedded".equals(section)) embedded++;
                else return 0;
                start = part.end();
            } else if ("/article".equalsIgnoreCase(kind)) {
                if (start < 0 || page.substring(start, part.start()).replaceAll("<[^>]*>|&nbsp;|\\s+", "").isEmpty()) return 0;
                start = -1;
            } else {
                return part.end() == page.length() && start < 0 && dev == embedded ? dev : 0;
            }
        }
        return 0;
    }
}
