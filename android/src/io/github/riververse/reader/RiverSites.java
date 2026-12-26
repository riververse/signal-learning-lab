package io.github.riververse.reader;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** 将站内阅读、外部 HTTPS 资料和不支持的地址分开。导航及网络请求均检查同一份目录。 */
final class RiverSites {
    static final String START = "https://riververse.github.io/signal-learning-lab/start/";
    static final String HOME = START + "pocket.html";
    static final String CHECK_UPDATE = START + "check-update.html";
    private static final Set<String> REPOS = new HashSet<>(Arrays.asList(
            "signal-learning-lab", "sensor-engineering-lab", "ai-fieldnotes",
            "hardware-learning-lab", "mcu-software-lab", "culinary-learning-lab",
            "photography-learning-lab"));

    private RiverSites() {}

    /** 页内书签不产生主文档请求。比对迟到的网页回调时忽略片段，保留查询条件。 */
    static boolean sameDocument(String a, String b) {
        if (a == null || b == null) return false;
        int left = a.indexOf('#'), right = b.indexOf('#');
        return (left < 0 ? a : a.substring(0, left)).equals(right < 0 ? b : b.substring(0, right));
    }

    /** 返回可交给浏览器的 HTTPS 地址。拒绝嵌入账号、非标准端口与解析失败的输入。 */
    static URI secureUrl(String address) {
        if (address == null || address.isEmpty()) return null;
        try {
            URI uri = new URI(address);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null
                    || uri.getRawUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != 443)) {
                return null;
            }
            return uri;
        } catch (URISyntaxException invalid) {
            return null;
        }
    }

    /** 对完整主机和第一个路径段做精确匹配，排除点段、反斜线和二次解码的歧义。 */
    static boolean isInternal(String address) {
        URI uri = secureUrl(address);
        if (uri == null || !("riververse.github.io".equalsIgnoreCase(uri.getRawAuthority())
                || "riververse.github.io:443".equalsIgnoreCase(uri.getRawAuthority()))) return false;
        String path = uri.getPath();
        if (path == null || !path.startsWith("/") || uri.getRawPath().contains("%2F")
                || uri.getRawPath().contains("%2f") || path.contains("\\") || path.contains("%")
                || path.indexOf(0) >= 0 || path.contains("//")) return false;
        String[] parts = path.split("/");
        if (parts.length < 2 || !REPOS.contains(parts[1])) return false;
        for (String part : parts) {
            if (".".equals(part) || "..".equals(part)) return false;
        }
        return true;
    }
}
