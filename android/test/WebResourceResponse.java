package android.webkit;

import java.io.InputStream;
import java.util.Map;

/** 将实际生产代码生成的响应头与流交给 JVM 断言。 */
public final class WebResourceResponse {
    public final InputStream stream;
    public final Map<String,String> headers;
    public WebResourceResponse(String mime, String charset, int code, String reason,
            Map<String,String> headers, InputStream stream) {
        this.headers = headers;
        this.stream = stream;
    }
}
