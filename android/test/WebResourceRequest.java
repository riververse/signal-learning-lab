package android.webkit;

/** 仅模拟静态 GET 的读取参数，页面导航授权由 ReaderPolicyTest 另测。 */
public final class WebResourceRequest {
    private final String path;
    private final boolean main;
    public WebResourceRequest(String name, boolean main) { this.path="/signal-learning-lab/start/"+name; this.main=main; }
    public WebResourceRequest getUrl() { return this; }
    public String toString() { return "https://riververse.github.io"+path; }
    public String getEncodedPath() { return path; }
    public String getQueryParameter(String name) { return null; }
    public String getMethod() { return "GET"; }
    public boolean isForMainFrame() { return main; }
}
