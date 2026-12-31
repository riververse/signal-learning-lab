// 旧站书签保留明确的教材标识，参数不进入请求。
location.replace('../cognition.html'+(/^#(contents|transfer|weave|birds|network|continue)$/.test(location.hash)?location.hash:'#continue'));
