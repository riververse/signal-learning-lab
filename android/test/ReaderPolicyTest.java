package io.github.riververse.reader;

import java.nio.charset.StandardCharsets;
import java.security.KeyPairGenerator;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;

/** 仅用临时生成的公钥和合成输入，检查生产代码的路由判断、导出字段和未配置行为。 */
final class ReaderPolicyTest {
    private static int assertions;

    static void require(boolean valid, String name) {
        if (!valid) throw new AssertionError(name);
        assertions++;
    }

    private static boolean accepts(String address) {
        return ReaderPolicy.relay(RiverSites.HOME, address, "POST", false, false);
    }

    public static void main(String[] args) throws Exception {
        String site = ReaderBuild.ORIGIN;
        String[] paths = {"/v1/progress","/v2/pair","/v2/sync/capabilities",
                "/v2/sync/snapshot","/v2/sync/pull","/v2/sync/push",
                "/v2/device/scopes","/v2/device/unbind","/v2/privacy/delete"};
        require(RiverSites.HOME.equals("https://riververse.github.io/signal-learning-lab/start/pocket.html"), "HOME");
        for (String path : paths) {
            String url = site+path;
            require(accepts(url), "POST");
            require(ReaderPolicy.relay(RiverSites.START+"?full=1#course-4-2", url, "OPTIONS", false, false), "preflight");
            require(ReaderPolicy.relay(RiverSites.START+"index.html#progress-panel", url, "POST", false, false), "panel");
            for (String method : new String[]{"GET","HEAD","PUT","PATCH","DELETE"}) {
                require(!ReaderPolicy.relay(RiverSites.HOME, url, method, false, false), "method "+method);
            }
            require(!ReaderPolicy.relay(RiverSites.HOME, url, "POST", true, false), "navigation");
            require(!ReaderPolicy.relay(RiverSites.HOME, url, "POST", false, true), "redirect");
            for (String suffix : new String[]{"/","?x=1","#x","%2f","/../pull","-extra"}) {
                require(!accepts(url+suffix), "not an exact route");
            }
            for (String host : new String[]{"https://relay.test","http://relay.test:38443",
                    "https://relay.test:38444","https://relay.test:38443@other.test",
                    "https://other.test@relay.test:38443","https://relay.test.other.test:38443"}) {
                require(!accepts(host+path), "not the configured origin");
            }
            for (String source : new String[]{null,"about:blank","file:///local", RiverSites.START+"unknown.html",
                    "https://riververse.github.io/sensor-engineering-lab/","https://other.test/pocket.html"}) {
                require(!ReaderPolicy.relay(source, url, "POST", false, false), "not a reading page");
            }
        }
        // 旧目录只承担跳转。即使是同源的日报、技术正文或同名子目录也不能同步认知记录。
        String course=RiverSites.COGNITION+"?river=next#transfer";
        String[] actions={"submissions","changes","withdraw","delete","settings"};
        require(ReaderPolicy.learningPage(course),"course resume");
        require(ReaderPolicy.relay(course,site+"/v1/progress","POST",false,false),"existing v1 pending");
        require(!ReaderPolicy.relay(course,site+"/v2/device/unbind","POST",false,false),"no device admin");
        for (String action : actions) {
            String route="/v2/cognition/"+action, url=site+route;
            for (String source : new String[]{course,RiverSites.HOME+"#mine"}) {
                require(ReaderPolicy.relay(source,url,"OPTIONS",false,false),"cognition preflight");
                require(ReaderPolicy.relay(source,url,"POST",false,false),"cognition post");
                for (String method : new String[]{"GET","HEAD","PUT","PATCH","DELETE"})
                    require(!ReaderPolicy.relay(source,url,method,false,false),"cognition method");
                require(!ReaderPolicy.relay(source,url,"POST",true,false),"cognition navigation");
                require(!ReaderPolicy.relay(source,url,"POST",false,true),"cognition redirect");
                for (String suffix : new String[]{"/","?x=1","#x","%2f","/../settings","-extra"})
                    require(!ReaderPolicy.relay(source,url+suffix,"POST",false,false),"cognition exact path");
            }
            for (String source : new String[]{null,RiverSites.START+"?full=1#learning-now",
                    RiverSites.START+"signal-book.html",RiverSites.START+"cognition/",
                    RiverSites.START+"radar/2026-12-01.html",RiverSites.START+"x/cognition.html",
                    RiverSites.START+"%63ognition.html","https://riververse.github.io/ai-fieldnotes/cognition.html"})
                require(!ReaderPolicy.relay(source,url,"POST",false,false),"cognition wrong page");
            for (String host : new String[]{"https://relay.test","https://relay.test:38443@other.test",
                    "https://relay.test.other.test:38443","http://relay.test:38443"})
                require(!ReaderPolicy.relay(course,host+route,"POST",false,false),"cognition origin");
        }
        require(!accepts(site+"/v2/cognition/feedback"),"no teacher route");
        require(!accepts(site+"/v2/cognition/export"),"no delivery route");
        require(RiverSites.isInternal(RiverSites.START+"radar/2026-12-01.html"),"radar link");
        require(!RiverSites.isInternal(RiverSites.START+"radar/%2e%2e/index.html"),"radar traversal");
        String back=RiverSites.HOME+"#radar-back";
        for (String name : new String[]{"index.html","archive.html","2026-12-28.html","2026-12-29.html"}) {
            String legacy="radar/"+name, flat="radar-"+name;
            String page=RiverSites.START+flat+"?lang=en#item-4";
            require(flat.equals(RiverSites.radarMirror(legacy,true)),"isolated daily issue");
            require(RiverSites.radarMirror(legacy,false)==null,"live date preserved");
            require(RiverSites.radarBack(page,back,true),"local daily back");
            require(!RiverSites.radarBack(page,back,false),"live back unchanged");
            require(!RiverSites.radarBack(page,back+"?next=other",true),"exact daily back");
            require(!ReaderPolicy.learningPage(page),"no progress access from daily issue");
        }
        require("radar-index.html".equals(RiverSites.radarMirror("radar/",true)),"offline latest");
        for (String bad : new String[]{"radar/other.html","radar/%69ndex.html","radar/2026-12-30.html",
                "../radar/2026-12-28.html","radar/%2findex.html","x/radar/index.html","radar//archive.html"})
            require(RiverSites.radarMirror(bad,true)==null,"fixed archive names");
        require(!RiverSites.radarBack(RiverSites.COGNITION,back,true),"other page cannot trigger back");
        require(!RiverSites.radarBack("https://other.test/radar-index.html",back,true),"other host cannot trigger back");
        require(!accepts(site+"/v2/sync/reset"), "no admin route");
        String id = "11111111111111111111111111111111";
        KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
        generator.initialize(new ECGenParameterSpec("secp256r1"));
        String publicKey = Base64.getEncoder().encodeToString(generator.generateKeyPair().getPublic().getEncoded());
        String wire = "\""+id+"."+publicKey.replace('/','_')+"."+ReaderBuild.TARGET+"\"";
        String expected = "{\"deviceId\":\""+id+"\",\"publicKey\":\""+publicKey+"\",\"target\":\""+ReaderBuild.TARGET+"\"}\n";
        require(expected.equals(new String(ReaderPolicy.registration(wire), StandardCharsets.UTF_8)), "device file");
        for (String input : new String[]{null, "", "null", wire+wire, wire+"private", wire.substring(1),
                wire.replace(ReaderBuild.TARGET,"0123456789abcdee"), wire.replace("MFkw","AAAA"), wire.replace(id,"bad")})
            require(ReaderPolicy.registration(input) == null, "invalid export");
        ReaderBuild.ORIGIN="";
        require(!accepts(site+"/v1/progress") && !accepts("/v1/progress"), "unconfigured");
        require(!accepts(site+"/v2/cognition/settings"),"cognition unconfigured");
        require("'none'".equals(ReaderPolicy.connectSources("cognition.html")),"unconfigured CSP");
        require(ReaderPolicy.registration(wire)==null, "unconfigured export");
        System.out.println("JVM ReaderPolicy OK, assertions="+assertions+", endpoints="+(paths.length+actions.length));
    }
}
