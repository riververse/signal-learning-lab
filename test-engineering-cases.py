#!/usr/bin/env python3
"""Offline content/build checks. Optional --baseline DIR verifies preservation.

These checks do not run vendor code, access hardware or claim browser visual QA.

2026-10-19 theme migration: the final stylesheet is river-experiments.css, the
shared navigation also has studio-nav, and the hardware entry is a studio-topic
link. Resource ordering, navigation destinations/current state, and the hardware
destination remain asserted. The --baseline checks preserve the prior five
cases and unrelated files, allowing only this append-only case release's files.
"""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
from datetime import date
from fractions import Fraction
import importlib.util,json,re,zlib,sys,unittest,subprocess,hashlib,math,cmath
ROOT=Path(__file__).resolve().parent
BASE=None
if '--baseline' in sys.argv:
    i=sys.argv.index('--baseline');BASE=Path(sys.argv[i+1]).resolve();del sys.argv[i:i+2]
def read(p):return (ROOT/p).read_text()
def data(p):return json.loads(read(p))
def module(name,path):
    spec=importlib.util.spec_from_file_location(name,ROOT/path);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod
class Doc(HTMLParser):
    def __init__(self,text):
        super().__init__();self.ids=[];self.links=[];self.scripts=[];self.styles=[];self.tags=[];self.feed(text)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs);self.tags.append((tag,a))
        if 'id' in a:self.ids.append(a['id'])
        if tag=='a' and 'href' in a:self.links.append(a['href'])
        if tag=='script':self.scripts.append(a.get('src',''))
        if tag=='link' and a.get('rel')=='stylesheet':self.styles.append(a['href'])
class CasesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cases=data('engineering-cases.json')['cases'];cls.catalog=data('exploration-catalog.json');cls.html=read('engineering-cases.html');cls.doc=Doc(cls.html);cls.renderer=module('case_builder','build-engineering-cases.py');cls.explore=module('explore_builder','build-exploration.py')
    def test_01_substantial_distinct_cases(self):
        self.assertEqual(len(self.cases),37);self.assertEqual(len({x['vendor'] for x in self.cases}),18)
        self.assertEqual([c['id'] for c in self.cases],['nxp-magnetic-calibration','adi-vibration-chain','ti-ultrasonic-level','ti-fixed-point-fft','arm-biquad-state-precision','amd-cic-decimation-contract','ni-psd-window-normalization','px4-innovation-gating-contract','nxp-allan-averaging-contract','adi-sampling-jitter-budget','ti-sincos-angle-interpolation','intel-median-stream-contract','microchip-lockin-continuity','adi-interleaving-randomization','ti-dtmf-validation-contract','ti-aec-double-talk-freeze','adi-rational-src-phase-contract','adi-vibration-velocity-band','scipy-forward-backward-contract','ni-order-angle-resampling','mathworks-fft-block-convolution','ni-frf-coherence-acceptance','arm-fir-q15-headroom','adi-static-tilt-calibration','ti-eqep-speed-freshness','mathworks-bearing-envelope-band','adi-harmonic-gain-compensation','arm-q15-biquad-unit-pole','two-point-calibration-generation','beckhoff-el5131-timestamp-epoch','st-fmac-fir-output-age','adi-amr-unwrap-gap-contract','ams-daec-acceleration-budget','microchip-oversampling-dither-phase','ti-pwm-rc-ripple-settling-budget','arm-f32-noise-variance-cancellation','adi-iir-state-quantization-deadband'])
        for c in self.cases:
            self.assertGreater(len(json.dumps(c,ensure_ascii=False)),3500)
            for field in ['problem','constraints','decisions','results','pitfalls','reproduction','environment','publication','evidence','exercise','sources','license']:self.assertTrue(c[field])
            self.assertGreaterEqual(len(c['reproduction']),4);self.assertGreaterEqual(len(c['sources']),3)
    def test_02_learning_and_reproduction_boundaries(self):
        for c in self.cases:
            self.assertEqual(c['status'],'待学习');self.assertEqual(c['reproduction_status'],'未本站实物复现')
            self.assertLessEqual(date.fromisoformat(c['last_verified']),date.fromisoformat(data('engineering-cases.json')['verified_at']))
        self.assertEqual([c['last_verified'] for c in self.cases],['2026-10-17']*3+['2026-10-18','2026-10-19','2026-10-20','2026-10-21','2026-10-22','2026-10-23','2026-10-24','2026-10-25','2026-10-26','2026-10-27','2026-10-30','2026-10-31','2026-11-01','2026-11-02','2026-11-03','2026-11-04','2026-11-05','2026-11-08','2026-11-10','2026-11-11','2026-11-14','2026-11-15','2026-11-16','2026-11-17','2026-12-03','2026-12-04','2026-12-05','2026-12-06','2026-12-24','2026-12-25','2026-12-27','2026-12-29','2026-12-31','2027-01-02'])
        self.assertIn('拟议复现',self.html);self.assertIn('未编译或执行',self.html);self.assertIn('没有本案例的独立实测',self.html)
        self.assertNotIn('data-learning-complete',self.html);self.assertNotIn('learning-progress.js',self.html)
    def test_03_dates_are_separate(self):
        for c in self.cases:
            date.fromisoformat(c['last_verified']);self.assertNotEqual(c['publication'],c['last_verified'])
            for s in c['sources']:self.assertTrue(s['date']);self.assertTrue(s['kind'])
        self.assertIn('2021-05',self.cases[1]['publication']);self.assertIn('未标明发布日期',self.cases[0]['publication'])
    def test_04_evidence_not_universal_specifications(self):
        self.assertIn('不是 3.5°',self.html);self.assertIn('32 kSPS',self.html);self.assertIn('13.9 kHz',self.html)
        self.assertIn('23.8 µV rms',self.html);self.assertIn('33.2 µV rms',self.html);self.assertIn('MCLK/16',self.html)
        self.assertIn('不是新的实物测试',self.html);self.assertIn('0.38875038',self.html)
    def test_05_only_primary_source_hosts(self):
        hosts=set()
        for c in self.cases:
            for s in c['sources']:
                u=urlsplit(s['url']);self.assertEqual(u.scheme,'https');self.assertIn(u.hostname,self.renderer.HOSTS);hosts.add(u.hostname)
        self.assertGreaterEqual(len(hosts),5);self.assertEqual([s['url'] for c in self.cases for s in c['sources'] if urlsplit(s['url']).hostname=='github.com'],['https://github.com/scipy/scipy/blob/v1.16.0/LICENSE.txt', 'https://github.com/PX4/PX4-Autopilot/blob/30e763b6780061d70a14894e3e8b06e6a656f9b8/src/modules/ekf2/EKF/ekf.h#L1182-L1221', 'https://github.com/PX4/PX4-Autopilot/blob/30e763b6780061d70a14894e3e8b06e6a656f9b8/src/modules/ekf2/EKF/ekf_helper.cpp#L369-L499', 'https://github.com/PX4/PX4-Autopilot/releases/tag/v1.15.0', 'https://github.com/PX4/PX4-Autopilot/blob/30e763b6780061d70a14894e3e8b06e6a656f9b8/LICENSE', 'https://github.com/ARM-software/CMSIS-DSP/blob/8f8bb8d56b346274c9b2918928f2d5c3dae51758/Source/FilteringFunctions/arm_fir_fast_q15.c', 'https://github.com/ARM-software/CMSIS-DSP/blob/8f8bb8d56b346274c9b2918928f2d5c3dae51758/Source/FilteringFunctions/arm_fir_q15.c', 'https://github.com/ARM-software/CMSIS-DSP/blob/8f8bb8d56b346274c9b2918928f2d5c3dae51758/Source/FilteringFunctions/arm_fir_init_q15.c', 'https://github.com/ARM-software/CMSIS-DSP/blob/8f8bb8d56b346274c9b2918928f2d5c3dae51758/LICENSE'])
    def test_06_all_case_citations_resolve(self):
        allids=[]
        for c in self.cases:
            ids={s['id'] for s in c['sources']};allids+=list(ids)
            for field in ['constraints','decisions','results','pitfalls']:
                for b in c[field]:self.assertTrue(set(b.get('refs',[]))<=ids)
        self.assertEqual(len(allids),len(set(allids)))
    def test_07_html_ids_unique(self):
        self.assertEqual(len(self.doc.ids),len(set(self.doc.ids)))
        for c in self.cases:self.assertIn(c['id'],self.doc.ids)
    def test_08_local_links_and_fragments(self):
        for file in ['engineering-cases.html','exploration.html']:
            d=Doc(read(file))
            for href in d.links:
                u=urlsplit(href)
                if u.scheme or u.netloc:continue
                dest=ROOT/(unquote(u.path) or file);self.assertTrue(dest.is_file(),href)
                if u.fragment:self.assertIn(unquote(u.fragment),Doc(dest.read_text()).ids,href)
    def test_09_new_resources_exist(self):
        for s in self.doc.scripts+self.doc.styles:self.assertTrue((ROOT/urlsplit(s).path).is_file(),s)
        self.assertEqual(self.doc.styles[-1].split('?')[0],'river-experiments.css')
        self.assertEqual([x.split('?')[0] for x in self.doc.styles[-3:]],['river-design.css','river-reading.css','river-experiments.css'])
        self.assertIn('river-study.js', [urlsplit(s).path for s in self.doc.scripts])
    def test_09b_components_have_scoped_layout(self):
        css=read('engineering-cases.css')
        self.assertIn('.engineering-cases-page .case-chain{display:flex;flex-wrap:wrap',css)
        self.assertIn('.engineering-cases-page .case-transfer .project-links{display:flex;flex-wrap:wrap',css)
        self.assertIn('max-width:700px',css)
    def test_10_existing_navigation(self):
        nav=re.search(r'<nav\b[^>]*\bclass="[^"]*\barchitecture-nav\b[^"]*"[^>]*>.*?</nav>',self.html,re.S).group()
        links=Doc(nav).links
        self.assertEqual(links,['knowledge.html','simulation.html','next-learning.html','exploration.html'])
        self.assertEqual(nav.count('aria-current="page"'),1)
    def test_shared_reading_tools_and_home_route(self):
        # 三个生成页面与各阅读页共用封面入口。防止再次生成后丢失导航或加载两次工具。
        for file in ROOT.glob('*.html'):
            html=read(file)
            if 'class="lab-site-header architecture-header"' not in html:
                continue
            self.assertEqual(html.count('href="start/index.html"'),1,file)
            self.assertEqual(html.count('src="river-study.js?'),1,file)
            # 顶栏已取消装饰动效和提问组件，生成模板也不得重新挂载旧按钮。
            self.assertNotRegex(html, r'(?:src|href)="(?:question-helper\.(?:js|css)|signal-motion\.js)\b',file)
            self.assertNotIn('随时提问',html,file)
        for asset in ['river-study.js','river-study.css','river-atlas.css','start/index.html']:
            self.assertTrue((ROOT/asset).is_file())
    def test_11_catalog_schema_and_required_fields(self):
        self.assertEqual(self.catalog['schema_version'],1);self.assertEqual(len(self.catalog['projects']),20)
        self.assertEqual([p['id'] for p in self.catalog['projects']],['a121-presence','a121-breathing','ti-people-tracking','cmsis-dsp','liquid-dsp','gnu-radio','px4-ekf2','radarsimpy','nxp-magnetic-calibration','adi-vibration-chain','ti-ultrasonic-level','w1700k-sdr-stream-integrity', 'pyroomacoustics-rir-delay', 'inslib-frozen-imu-veto', 'novadsp-asrc-clock-drift', 'tinymind-fixed-fft-cycles', 'doppler-dsp-fir-checkpoint', 'esphome-wake-filter-validation','cecht-endpoint-phase-calibration','minikalman-delayed-measurement'])
        required=set(self.catalog['projects'][0])
        # Keep the original catalog entries; later reading cases live in the page index.
        for c in self.cases[:3]:
            p=next(p for p in self.catalog['projects'] if p['id']==c['id'])
            self.assertTrue(required<=set(p));self.assertEqual(p['status'],'待学习');self.assertEqual(p['reproduction_status'],'未在本站复现')
            self.assertEqual(p['learning_links'][0]['url'],'engineering-cases.html#'+c['id'])
    def test_11a_new_sdr_scope_and_arithmetic(self):
        p=next(p for p in self.catalog['projects'] if p['id']=='w1700k-sdr-stream-integrity')
        self.assertEqual(p['id'],'w1700k-sdr-stream-integrity')
        self.assertEqual(p['status'],'待学习');self.assertEqual(p['reproduction_status'],'未在本站复现')
        self.assertEqual(p['last_verified'],'2026-10-26')
        content=json.dumps(p,ensure_ascii=False)
        for token in ['10.24 Gbit/s','9.6 Gbit/s','640/2','混叠','24 小时','dBFS','GPL-2.0-only','129','未在本站复现']:
            self.assertIn(token,content)
        for source in p['official_links']+p['license_links']:
            self.assertIn('/0b0413e4309f0c083702fa4eb2d1c2bca4532163/',source['url'])
            self.assertEqual(urlsplit(source['url']).hostname,'github.com')
        # Independent arithmetic, not a replay, project execution or network benchmark.
        self.assertEqual(320_000_000*32/1e9,10.24)
        self.assertEqual(320_000_000*(32+28)/2/1e9,9.6)
        self.assertEqual(7*32,8*28)
        self.assertEqual((129-1)//2,64)
        self.assertEqual(len({u['id'] for u in self.catalog['recent_updates']}),len(self.catalog['recent_updates']))
        note=next(u for u in self.catalog['recent_updates'] if u['id']=='w1700k-sdr-sample-contract')
        self.assertEqual(note['project_id'],p['id'])
        self.assertIn('非正式 release',note['date_label'])
    def test_11b_exploration_escape_and_filter(self):
        p=dict(self.catalog['projects'][-1]);p['title']='<img src=x onerror="bad"> & "'
        rendered=self.explore.render_card(p,self.catalog['categories'])
        self.assertIn('&lt;img src=x onerror=&quot;bad&quot;&gt;',rendered)
        self.assertNotIn('<img src=x',rendered)
        script="const a=require('node:assert/strict'),f=require('./exploration.js');a.equal(f.matches({category:'dsp',text:'W1700K SDR FFT'},'dsp',' w1700k fft '),true);a.equal(f.matches({category:'dsp',text:'W1700K SDR FFT'},'radar','w1700k'),false);a.equal(f.matches({category:'dsp',text:'W1700K SDR FFT'},'all','missing'),false);"
        subprocess.run(['node','-e',script],cwd=ROOT,check=True,capture_output=True)
    def test_11c_rir_source_scope_delay_and_prior_catalog_preserved(self):
        p=next(p for p in self.catalog['projects'] if p['id']=='pyroomacoustics-rir-delay')
        self.assertEqual(p['category'],'dsp')
        self.assertEqual(p['status'],'待学习');self.assertEqual(p['reproduction_status'],'未在本站复现')
        self.assertEqual(p['last_verified'],'2026-11-02')
        content=json.dumps(p,ensure_ascii=False)
        for token in ['2026-05-01','0.10.1','160 点','40 点','2.5 ms','MIT','Beta','>=3.9','Sabine','未执行上游测试','不是 11 月新发布']:
            self.assertIn(token,content)
        for link in p['official_links']+p['license_links']:
            self.assertEqual(urlsplit(link['url']).hostname,'github.com')
            self.assertTrue('/f02b01dd6609709e2089aefa5d1e59c91d3a0601/' in link['url'] or link['url']=='https://github.com/LCAV/pyroomacoustics/releases/tag/v0.10.1')
        # Original paper arithmetic, not a project run or acoustic validation.
        self.assertAlmostEqual(3.43/343,.01)
        self.assertAlmostEqual(3.43/343*16000,160)
        self.assertEqual(81//2,40)
        self.assertEqual(40/16000*1000,2.5)
        note=next(u for u in self.catalog['recent_updates'] if u['id']=='pyroomacoustics-rir-time-reference')
        self.assertEqual(note['project_id'],p['id']);self.assertIn('不是 11 月新发布',note['date_label'])
        old_projects=self.catalog['projects'][:12]
        # 12 月 14 日和 7 日的记录按时间倒序置顶。逐条核对归属，再校验原十条的内容。
        new, newest, latest, previous = self.catalog['recent_updates'][:4]
        self.assertEqual((new['id'],new['project_id'],new['last_verified']),('minikalman-delayed-v092-dec2026','minikalman-delayed-measurement','2026-12-28'))
        self.assertEqual((newest['id'],newest['project_id'],newest['last_verified']),('cecht-phase-paper-dec2026','cecht-endpoint-phase-calibration','2026-12-21'))
        self.assertEqual(latest['id'], 'esphome-wake-calibration-dec2026')
        self.assertEqual(latest['project_id'], 'esphome-wake-filter-validation')
        self.assertEqual(latest['last_verified'], '2026-12-14')
        self.assertEqual(previous['id'], 'doppler-fir-resume-v088')
        self.assertEqual(previous['project_id'], 'doppler-dsp-fir-checkpoint')
        old_notes=self.catalog['recent_updates'][4:14]
        self.assertEqual(hashlib.sha256(json.dumps(old_projects,ensure_ascii=False,sort_keys=True).encode()).hexdigest(),'35fdc6652cf5cd73abcec43a5edc1d722a18a9aedb418bce8dd1d7c38b2c671a')
        self.assertEqual(hashlib.sha256(json.dumps(old_notes,ensure_ascii=False,sort_keys=True).encode()).hexdigest(),'d66d128de0f388b21c000646cdac20e3e7e4d616043fc7483b03cc63afbdbdbb')
        self.assertEqual(hashlib.sha256(json.dumps(self.catalog['radar_guide'],ensure_ascii=False,sort_keys=True).encode()).hexdigest(),'fc4c6b9863010ec45ef8bced67b78b371ad3acf790abbe4282b34364971f90fa')
    def test_12_deterministic_builds(self):
        for script,output in [('build-engineering-cases.py','engineering-cases.html'),('build-exploration.py','exploration.html')]:
            before=(ROOT/output).read_bytes();subprocess.run([sys.executable,str(ROOT/script)],check=True,capture_output=True);self.assertEqual(before,(ROOT/output).read_bytes())
    def test_13_url_validation_rejects_unsafe_values(self):
        for m in [self.renderer,self.explore]:
            func=getattr(m,'url',getattr(m,'safe_url',None))
            for v in ['javascript:alert(1)','https://evil.example/a','https://www.ti.com@evil.example/a','https://www.ti.com:443/a','https://www.ti.com/a\nx']:
                with self.assertRaises(ValueError,msg=v):func(v,True)
            for v in ['../index.html','//evil.example/a','javascript:alert(1)','evil.html']:
                with self.assertRaises(ValueError,msg=v):func(v)
    def test_14_escape_content(self):
        self.assertEqual(self.renderer.txt('<img src=x onerror="bad">'),'&lt;img src=x onerror=&quot;bad&quot;&gt;')
    def test_15_reading_page_no_data_collection(self):
        self.assertFalse(any(not s for s in self.doc.scripts))
        self.assertNotRegex(self.html,r'<(?:form|iframe|object|embed)\b')
        for c in self.cases:self.assertNotRegex(json.dumps(c),r'file:///|/workspace/|localhost|@gmail|@openai')
    def test_16_ti_arithmetic_on_public_numbers(self):
        # TIDU616 p.6 Table 3: numeric data only; arithmetic, never a new physical test.
        h=[39,70,98,133,164,212.5,271,402,457.5,550,630,760,781,876]
        t=[51.42,93.05,129.57,175.85,220.77,285.57,365.10,539.41,613.59,738.05,845.89,1018.77,1047.61,1174.43]
        e=[x-y*1491.50/2000 for x,y in zip(h,t)]
        self.assertAlmostEqual(sum(map(abs,e))/len(e),.6514410714285671,12)
        self.assertAlmostEqual(sum(e)/len(e),.05079214285713819,12)
        self.assertAlmostEqual(sum(abs(y)/x*100 for x,y in zip(h,e))/len(e),.4853390815996133,12)
        self.assertAlmostEqual(1491.5/2000,.74575,12)
        self.assertGreater(abs(sum(map(abs,e))/len(e)-.38875038),.2)
    def test_17_existing_home_and_knowledge_content(self):
        # Pin the current public home and knowledge pages, including the learning summary.
        # Pin BOTH approved blocks: any unreviewed edit inside the whitelist must still fail.
        expected = {'index.html': 'cecf5aa45f405d990f6cd0fa3b6d05d78f9f18e3d49702348c4814bc9794d064', 'knowledge.html': 'cecf5aa45f405d990f6cd0fa3b6d05d78f9f18e3d49702348c4814bc9794d064'}
        # 核对含示教和反馈脚本的入口，两份正文及学习摘要继续做完整校验。原有课程正文和学习摘要保持不变。
        # Keep both full-byte guards and require their alias contract explicitly.
        page_hashes = {'index.html': '77ccdf06ceb70645a51faaddec756d243113db52ff1208ddf0ad4ddfe5d1b1f8', 'knowledge.html': '77ccdf06ceb70645a51faaddec756d243113db52ff1208ddf0ad4ddfe5d1b1f8'}
        self.assertEqual(read('index.html'),read('knowledge.html'))
        for name, version in [('index.html','2026-12-27.1'),('knowledge.html','2026-12-27.1')]:
            source=read(name)
            self.assertEqual(source.count('href="start/index.html#course-4"'), 2)
            self.assertNotIn('../学习计划/',source)
            self.assertIn('class="lesson-chart" tabindex="0" role="slider"',source)
            matches=list(re.finditer(r'<section class="featured wrap" id="continue">.*?</section>',source,re.S))
            self.assertEqual(len(matches),1)
            block=matches[0].group()
            self.assertEqual(hashlib.sha256(block.encode()).hexdigest(),expected[name])
            tag='<script src="learning-progress.js?v='+version+'" defer></script>'
            self.assertEqual(source.count(tag),1)
            self.assertEqual(hashlib.sha256((ROOT/name).read_bytes()).hexdigest(),page_hashes[name])
        subprocess.run(['node',str(ROOT/'test-learning-progress.cjs')],check=True,capture_output=True)
        for c in self.cases[:3]:self.assertIn('engineering-cases.html#'+c['id'],read('index.html'))
        for c in self.cases:self.assertIn('#'+c['id'],self.doc.links)
        hardware=[a for tag,a in Doc(read('index.html')).tags if tag=='a' and a.get('href')=='hardware-filters.html' and 'studio-topic' in a.get('class','').split()]
        self.assertEqual(len(hardware),1,'The homepage subject index must retain the hardware topic entry')
    @unittest.skipUnless(BASE,'Pass --baseline DIR for preservation checks')
    def test_18_all_unrelated_files_preserved(self):
        changed={'engineering-cases.json','engineering-cases.html','build-engineering-cases.py','test-engineering-cases.py'}
        for p in BASE.iterdir():
            if p.is_file() and p.name not in changed:self.assertEqual(p.read_bytes(),(ROOT/p.name).read_bytes(),p.name)
        self.assertEqual(len(list(BASE.glob('*.html'))),len(list(ROOT.glob('*.html'))))
        self.assertTrue(all((ROOT/p.name).exists() for p in BASE.glob('*.html')))
    def test_18a_question_helper_case_context(self):
        subprocess.run(['node',str(ROOT/'test-question-helper.cjs')],check=True,capture_output=True)
    @unittest.skipUnless(BASE,'Pass --baseline DIR for preservation checks')
    def test_18b_question_helper_preserved(self):
        guard="    if(file==='engineering-cases.html')return '';\n"
        helper=read('question-helper.js')
        self.assertEqual(helper.count(guard),1)
        self.assertEqual(helper,(BASE/'question-helper.js').read_text())
    @unittest.skipUnless(BASE,'Pass --baseline DIR for preservation checks')
    def test_19_existing_lesson_html_byte_preserved(self):
        for name in ['index.html','knowledge.html']:
            self.assertEqual((ROOT/name).read_bytes(),(BASE/name).read_bytes())
    @unittest.skipUnless(BASE,'Pass --baseline DIR for preservation checks')
    def test_20_existing_catalog_entries_preserved(self):
        for name in ['exploration-catalog.json','exploration.html','build-exploration.py']:
            self.assertEqual((ROOT/name).read_bytes(),(BASE/name).read_bytes())
    @unittest.skipUnless(BASE,'Pass --baseline DIR for preservation checks')
    def test_21_existing_cases_unchanged(self):
        old=json.loads((BASE/'engineering-cases.json').read_text())
        self.assertEqual(self.cases[:len(old['cases'])],old['cases'])
        for c in old['cases']:
            pattern=r'<article class="case-study" id="'+re.escape(c['id'])+r'".*?</article>'
            self.assertEqual(re.search(pattern,self.html,re.S).group(),re.search(pattern,(BASE/'engineering-cases.html').read_text(),re.S).group())
    def test_22_fixed_point_case_contracts(self):
        case=next(c for c in self.cases if c['id']=='ti-fixed-point-fft');text=json.dumps(case,ensure_ascii=False)
        for token in ['1.30.00.02','MSP430FR5994','512 字节','1792 字节','31.25 ms','15.625 ms','MSP_LEA_INVALID_ADDRESS','MSP_LEA_INCORRECT_REVISION','Software Manifest','未确认','无本站或独立第三方板卡实测']:
            self.assertIn(token,text)
        self.assertIn(f'工程阅读 / {len(self.cases)} 个案例',self.html)
        self.assertNotIn('第一批 3 个案例',self.html)
        self.assertEqual(case['id'],'ti-fixed-point-fft')
        self.assertNotIn(case['id'],[p['id'] for p in self.catalog['projects']])
    def test_23_own_fft_model_not_vendor_execution(self):
        # Independent ideal DFT only: no Q15 kernel, vendor source or hardware.
        n,fs,amplitude,k=256,8192,.5,32
        signal=[amplitude*math.cos(2*math.pi*k*i/n) for i in range(n)]
        coefficient=sum(x*cmath.exp(-2j*math.pi*k*i/n) for i,x in enumerate(signal))
        fixed=abs(coefficient)/(n/2)
        self.assertAlmostEqual(abs(coefficient),64,10)
        self.assertAlmostEqual(fixed,.5,12)
        self.assertAlmostEqual(2*fixed/n,.00390625,12)
        self.assertAlmostEqual(fixed/(2*fixed/n),128,12)
        self.assertEqual(fs/n,32);self.assertEqual(k*fs/n,1024)
        self.assertEqual(200/(fs/n),6.25);self.assertEqual(2100/(fs/n),65.625)
        self.assertEqual(n/fs*1000,31.25);self.assertEqual((n/2)/fs*1000,15.625)
        self.assertEqual((256+256+384)*2,1792)
        self.assertEqual(2*n,512)
    def test_24_new_primary_host_still_strict(self):
        self.renderer.url('https://software-dl.ti.com/msp430/',True)
        for value in ['https://software-dl.ti.com.evil.example/x','https://software-dl.ti.com@evil.example/x','http://software-dl.ti.com/x']:
            with self.assertRaises(ValueError):self.renderer.url(value,True)
    def test_25_biquad_case_evidence_and_migration_contract(self):
        c=next(c for c in self.cases if c['id']=='arm-biquad-state-precision')
        content=json.dumps(c,ensure_ascii=False)
        for token in ['1.14.3','2023-01-20','postShift','1.99798583984375','0.998992919921875','168 字节','32 ms','未下载、编译或执行','不是整机应用报告','LICENSE.txt','Apache 2.0','无本站或独立第三方板卡实测']:
            self.assertIn(token,content)
        self.assertEqual(c['last_verified'],'2026-10-19')
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        self.assertTrue(all('/v1.14.3/' in s['url'] for s in c['sources'] if 'arm-software.github.io' in s['url']))
        self.assertEqual({urlsplit(s['url']).hostname for s in c['sources']},{'arm-software.github.io','www.keil.arm.com'})
        self.assertIn('knowledge.html?topic=iir-fir',[link['url'] for link in c['learning_links']])
        self.assertIn('没有模拟 CMSIS-DSP',content)
    @staticmethod
    def own_df1(samples,coeffs,state=(0.,0.,0.,0.)):
        # Original ideal recurrence, not a vendor implementation or Q15 emulator.
        # Keep one explicit state per stream; do not download or execute CMSIS-DSP.
        b0,b1,b2,a1,a2=coeffs;x1,x2,y1,y2=state;out=[]
        for x in samples:
            y=b0*x+b1*x1+b2*x2+a1*y1+a2*y2
            out.append(y);x1,x2,y1,y2=x,x1,y,y1
        return out,(x1,x2,y1,y2)
    def test_26_own_biquad_exact_baseline_and_wrong_sign(self):
        coeffs=[.0625,0,0,1.5,-.5625]
        stored=[round(c*2**14) for c in coeffs]
        self.assertEqual(stored,[1024,0,0,24576,-9216])
        self.assertEqual([stored[0],0,*stored[1:]],[1024,0,0,0,24576,-9216])
        self.assertEqual([c/2**14 for c in stored],coeffs)
        response,_=self.own_df1([.25,0,0,0],coeffs)
        self.assertEqual(response,[.015625,.0234375,.0263671875,.0263671875])
        self.assertEqual([y*2**15 for y in response],[512,768,864,864])
        self.assertEqual(coeffs[0]/(1-coeffs[3]-coeffs[4]),1)
        a1,a2=-1.5,.5625
        poles=[(a1+cmath.sqrt(a1*a1+4*a2))/2,(a1-cmath.sqrt(a1*a1+4*a2))/2]
        self.assertAlmostEqual(poles[0].real,.3106601717798212,14)
        self.assertAlmostEqual(poles[1].real,-1.8106601717798212,14)
        self.assertGreater(max(map(abs,poles)),1.8)
    def test_27_own_near_unit_coefficient_failure(self):
        # Exact decimal rational inputs, nearest-integer conversion only.
        from fractions import Fraction as F
        r=F(999,1000)
        q=[round(c*2**14) for c in [(1-r)**2,0,0,2*r,-r*r]]
        self.assertEqual(q,[0,0,0,32735,-16351])
        b0,b1,b2,a1,a2=[F(c,2**14) for c in q]
        self.assertEqual(b0,0);self.assertEqual(a1+a2,1)
        # Characteristic polynomial has roots 1 and 16351/16384.
        for z in [F(1),F(16351,16384)]:self.assertEqual(z*z-a1*z-a2,0)
        output,_=self.own_df1([.25,-.25,.125]*20,list(map(float,[b0,b1,b2,a1,a2])))
        self.assertEqual(output,[0.]*60)
        # Own floor-quantized positive-state recurrence. No claim of vendor bit equivalence.
        y1=y2=64
        for _ in range(128):
            y=(q[3]*y1+q[4]*y2)//2**14
            self.assertEqual(y,64);y1,y2=y,y1
    def test_28_own_cascade_preserves_nonzero_input_and_dc(self):
        from fractions import Fraction as F
        r=F(999,1000);b=round((1-r)*2**15);a=round(r*2**15)
        self.assertEqual([b,0,0,0,a,0],[33,0,0,0,32735,0])
        self.assertGreater(b,0);self.assertLess(F(a,2**15),1)
        self.assertEqual(F(a,2**15),F('0.998992919921875'))
        self.assertEqual((F(b,2**15)/(1-F(a,2**15)))**2,1)
        self.assertNotEqual(F(a,2**15),r)
        y=64
        for _ in range(64):y=a*y//2**15
        self.assertEqual(y,0)
    def test_29_own_stream_block_and_channel_invariants(self):
        coeffs=[.0625,0,0,1.5,-.5625]
        a=[.25]+[0.]*63;b=[0.]*8+[-.125]*56
        expected,final=self.own_df1(a,coeffs)
        state=(0.,0.,0.,0.);chunked=[];offset=0
        for size in [1,7,24,32]:
            part,state=self.own_df1(a[offset:offset+size],coeffs,state)
            chunked.extend(part);offset+=size
        self.assertEqual(offset,len(a));self.assertEqual(chunked,expected);self.assertEqual(state,final)
        reset_output=[];offset=0
        for size in [1,7,24,32]:
            part,_=self.own_df1(a[offset:offset+size],coeffs)
            reset_output.extend(part);offset+=size
        self.assertNotEqual(reset_output,expected);self.assertEqual(reset_output[1],0)
        states=[(0.,0.,0.,0.)]*2;outputs=[[],[]]
        for i in range(64):
            for channel,samples in enumerate([a,b]):
                part,states[channel]=self.own_df1([samples[i]],coeffs,states[channel])
                outputs[channel].extend(part)
        self.assertEqual(outputs,[self.own_df1(samples,coeffs)[0] for samples in [a,b]])
        self.assertEqual(self.own_df1(a,coeffs)[0],expected)
    def test_30_biquad_memory_and_service_budget(self):
        self.assertEqual((6+4)*2,20)
        self.assertEqual((6+4)*2*2,40)
        self.assertEqual((6+4)*2*2+2*32*2,168)
        self.assertEqual(32/1000*1000,32)
    def test_31_arm_source_host_validation_is_exact(self):
        for value in ['https://arm-software.github.io/CMSIS-DSP/v1.14.3/index.html','https://www.keil.arm.com/packs/cmsis-dsp-arm/versions/']:
            self.renderer.url(value,True)
        for host in ['arm-software.github.io','www.keil.arm.com']:
            for value in [f'https://{host}.evil.example/a',f'https://{host}@evil.example/a',f'http://{host}/a',f'https://{host}:443/a']:
                with self.assertRaises(ValueError):self.renderer.url(value,True)
        with self.assertRaises(ValueError):self.renderer.url('https://other.github.io/CMSIS-DSP/v1.14.3/index.html',True)
    def test_32_biquad_keeps_general_question_context(self):
        script="const a=require('node:assert/strict'),h=require('./question-helper.js');a.equal(h.inferTopic('/engineering-cases.html','','#arm-biquad-state-precision',''),'');a.equal(h.inferTopic('/engineering-cases.html','?topic=iir-fir','#arm-biquad-state-precision',''),'iir-fir');"
        subprocess.run(['node','-e',script],cwd=ROOT,check=True,capture_output=True)
    def test_33_cic_evidence_scope_and_source_contract(self):
        c=next(c for c in self.cases if c['id']=='amd-cic-decimation-contract')
        content=json.dumps(c,ensure_ascii=False)
        for token in ['PG140','2026-07-22','2026-10-20','25 位','48 kSPS','6 kSPS','218.75 µs','150 位','162000','0.8726587924','0.007350932944','0.8423605','38.510 dB','未下载、编译或执行','无本站或独立第三方板卡实测','End User License','未接受协议','不是厂商规格']:
            self.assertIn(token,content)
        self.assertEqual(c['status'],'待学习')
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        self.assertEqual({urlsplit(s['url']).hostname for s in c['sources']},{'docs.amd.com'})
        self.assertTrue(all('/pg140-cic-compiler/' in s['url'] and 'contentId=' in s['url'] for s in c['sources']))
        self.assertEqual(data('engineering-cases.json')['verified_at'],'2027-01-02')
    @staticmethod
    def own_cic_coefficients():
        # Original finite convolution, no AMD model/HDL/code or copied coefficients.
        coefficients=[1]
        for _ in range(3):
            next_coefficients=[0]*(len(coefficients)+7)
            for i,value in enumerate(coefficients):
                for j in range(8):next_coefficients[i+j]+=value
            coefficients=next_coefficients
        return coefficients
    @classmethod
    def own_cic_fir(cls,samples):
        h=cls.own_cic_coefficients()
        # Exactly n=7,15,23,...; zero before input; no appended tail samples.
        return [sum(h[k]*samples[n-k] for k in range(min(len(h),n+1))) for n in range(7,len(samples),8)]
    @staticmethod
    def own_cic(samples,bits=None,saturate=False,state=None):
        # Original accepted-sample recurrence: N=3, R=8, M=1. No IP pipeline,
        # bit pruning or AXI buffering. Explicit modulo avoids undefined overflow.
        state=state or {'integrators':[0]*3,'comb':[0]*3,'count':0,'range_events':0}
        integrators=state['integrators'][:];comb=state['comb'][:]
        count=state['count'];range_events=state['range_events'];output=[]
        def cast(value):
            nonlocal range_events
            if bits is None:return value
            half=1<<(bits-1)
            if not -half<=value<half:range_events+=1
            return max(-half,min(half-1,value)) if saturate else (value+half)%(2*half)-half
        for sample in samples:
            value=sample
            for stage in range(3):
                integrators[stage]=cast(integrators[stage]+value)
                value=integrators[stage]
            count+=1
            if count==8:
                count=0
                for stage in range(3):
                    previous_input=value
                    value=cast(value-comb[stage]);comb[stage]=previous_input
                output.append(value)
        return output,{'integrators':integrators,'comb':comb,'count':count,'range_events':range_events}
    @staticmethod
    def own_cic_magnitude(frequency):
        if frequency==0:return 1.
        return abs(math.sin(math.pi*frequency*8/48000)/(8*math.sin(math.pi*frequency/48000)))**3
    def test_34_cic_finite_response_and_budget(self):
        h=self.own_cic_coefficients()
        self.assertEqual(h,[1,3,6,10,15,21,28,36,42,46,48,48,46,42,36,28,21,15,10,6,3,1])
        self.assertEqual(len(h),22);self.assertEqual(h,h[::-1]);self.assertEqual(sum(h),512)
        self.assertEqual(16+math.ceil(math.log2(sum(h))),25)
        self.assertEqual((len(h)-1)/2/48000*1e6,218.75)
        self.assertEqual(48000/8,6000)
        self.assertEqual((3+3)*25,150)
        self.assertEqual(3*48000+3*6000,162000)
        for value in [-32768,32767]:
            peak=value*sum(h)
            self.assertGreaterEqual(peak,-2**24);self.assertLessEqual(peak,2**24-1)
    def test_35_cic_frequency_and_alias_budget_reject_candidate(self):
        h=self.own_cic_coefficients()
        for frequency in [0,500,1000,3000,5000,5500,6000,12000,18000,24000]:
            from_fir=abs(sum(value*cmath.exp(-2j*math.pi*frequency*k/48000) for k,value in enumerate(h)))/512
            self.assertAlmostEqual(from_fir,self.own_cic_magnitude(frequency),13)
        desired=self.own_cic_magnitude(1000);interference=self.own_cic_magnitude(5000)
        self.assertAlmostEqual(desired,.872658792443122,14)
        self.assertAlmostEqual(interference,.007350932944101025,15)
        self.assertAlmostEqual(20*math.log10(desired),-1.183110624749309,12)
        self.assertAlmostEqual(20*math.log10(interference),-42.67315077814558,12)
        self.assertAlmostEqual(100*interference/desired,.8423604973395307,13)
        self.assertAlmostEqual(20*math.log10(100*interference/desired/.01),38.50995984660373,11)
        self.assertLess(20*math.log10(desired),-.5)
        self.assertGreater(100*interference/desired,.01)
        self.assertEqual(abs((5000+3000)%6000-3000),1000)
        # Direct filtered tones, then decimate: both appear at the same 1 kHz
        # output bin. Separate contributions; no unsupported phase summation.
        for frequency,amplitude in [(1000,1),(5000,100)]:
            samples=[amplitude*math.cos(2*math.pi*frequency*n/48000) for n in range(768)]
            output=[v/512 for v in self.own_cic_fir(samples)][6:]
            self.assertEqual(len(output),90)  # 15 complete output cycles, transient excluded.
            measured=2/len(output)*abs(sum(value*cmath.exp(-2j*math.pi*1000*m/6000) for m,value in enumerate(output)))
            self.assertAlmostEqual(measured,amplitude*self.own_cic_magnitude(frequency),11)
    def test_36_cic_full_width_modulo_matches_independent_fir(self):
        import random
        rng=random.Random(20261020)
        streams=[[32767]*128,[-32768]*128,[0]*128,
                 [rng.randrange(-32768,32768) for _ in range(4096)]]
        streams += [[0]*phase+[32767]+[0]*(127-phase) for phase in range(8)]
        for samples in streams:
            expected=self.own_cic_fir(samples)
            unbounded,_=self.own_cic(samples)
            actual,state=self.own_cic(samples,bits=25)
            self.assertEqual(actual,expected);self.assertEqual(unbounded,expected)
            self.assertEqual(len(actual),len(samples)//8)
            self.assertEqual(state['count'],len(samples)%8)
        _,state=self.own_cic([32767]*128,bits=25)
        self.assertGreater(state['range_events'],0,'Must exercise actual modulo boundaries')
    def test_37_cic_saturation_and_insufficient_width_are_failures(self):
        samples=[32767]*128;reference=self.own_cic_fir(samples)
        self.assertEqual(reference[:3],[3932040,14941752,16776704])
        self.assertEqual(reference[2:],[16776704]*14)
        narrowed,_=self.own_cic(samples,bits=24)
        saturated,_=self.own_cic(samples,bits=25,saturate=True)
        self.assertNotEqual(narrowed,reference);self.assertEqual(narrowed[2:],[-512]*14)
        self.assertNotEqual(saturated,reference);self.assertEqual(saturated[-4:],[0]*4)
        negative,_=self.own_cic([-32768]*128,bits=25)
        self.assertEqual(negative[2:],[-16777216]*14)
    def test_38_cic_block_phase_is_part_of_state(self):
        samples=[(i*997)%65536-32768 for i in range(128)]
        expected,final=self.own_cic(samples,bits=25)
        state=None;actual=[];offset=0
        for size in [1,7,13,2,37,68]:
            part,state=self.own_cic(samples[offset:offset+size],bits=25,state=state)
            actual.extend(part);offset+=size
        self.assertEqual(offset,len(samples));self.assertEqual(actual,expected);self.assertEqual(state,final)
        state=None;wrong=[];offset=0
        for size in [1,7,13,2,37,68]:
            if state:state['count']=0  # Negative case: keep values but lose decimation phase.
            part,state=self.own_cic(samples[offset:offset+size],bits=25,state=state)
            wrong.extend(part);offset+=size
        self.assertNotEqual(wrong,expected)
        for length in range(33):
            output,state=self.own_cic(samples[:length],bits=25)
            self.assertEqual(len(output),length//8);self.assertEqual(state['count'],length%8)
    def test_39_cic_wait_cycles_do_not_create_samples(self):
        samples=[(i*937)%5000-2500 for i in range(137)]
        # Synthetic channel trace, not AMD AXI simulation: idle, held payload,
        # then one acceptance per sample. Count only valid AND ready.
        cycles=[]
        for index,sample in enumerate(samples):
            cycles.append((False,True,0))
            cycles.extend([(True,False,sample)]*(index%3))
            cycles.append((True,True,sample))
        accepted=[sample for valid,ready,sample in cycles if valid and ready]
        wrongly_repeated=[sample for valid,ready,sample in cycles if valid]
        self.assertEqual(accepted,samples)
        reference=self.own_cic(samples,bits=25)
        self.assertEqual(self.own_cic(accepted,bits=25),reference)
        self.assertNotEqual(self.own_cic(wrongly_repeated,bits=25)[0],reference[0])
    def test_40_cic_host_validation_remains_exact(self):
        self.renderer.url('https://docs.amd.com/r/en-US/pg140-cic-compiler/CIC-Decimator',True)
        for value in ['https://docs.amd.com.evil.example/a','https://docs.amd.com@evil.example/a','http://docs.amd.com/a','https://docs.amd.com:443/a','https://download.amd.com/a']:
            with self.assertRaises(ValueError):self.renderer.url(value,True)
    def test_41_px4_source_contract_and_model(self):
        c=next(c for c in self.cases if c['id']=='px4-innovation-gating-contract')
        text=json.dumps(c,ensure_ascii=False)
        for token in ['30e763b6780061d70a14894e3e8b06e6a656f9b8','2024-09-18','3.418803','13.675214','null','BSD-3-Clause','CC BY 4.0','Joseph','NIS']:
            self.assertIn(token,text)
        subprocess.run([sys.executable,str(ROOT/'test-innovation-gate.py')],check=True,capture_output=True)
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        for host in ['docs.px4.io','api.github.com']:
            for bad in [f'https://{host}.evil.example/a',f'https://{host}@evil.example/a',f'http://{host}/a',f'https://{host}:443/a',f'https://{host}/unreviewed']:
                with self.assertRaises(ValueError):self.renderer.url(bad,True)
        with self.assertRaises(ValueError):self.renderer.url('https://github.com/PX4/PX4-Autopilot/blob/main/LICENSE',True)
    def test_42_allan_original_model_and_content_contract(self):
        c=next(c for c in self.cases if c['id']=='nxp-allan-averaging-contract')
        text=json.dumps(c,ensure_ascii=False)
        for token in ['AN5087','2015-02','2008-07-01','K−2m+1','K+1','1.095445115','0.495 s','没有由公开曲线','未实现置信区间','不是白噪声']:
            self.assertIn(token,text)
        subprocess.run([sys.executable,str(ROOT/'test-allan-model.py')],check=True,capture_output=True)
        for host in ['nvlpubs.nist.gov','www.nist.gov']:
            for bad in [f'https://{host}.evil.example/a',f'https://{host}@evil.example/a',f'http://{host}/a',f'https://{host}:443/a']:
                with self.assertRaises(ValueError):self.renderer.url(bad,True)
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
    def test_43_jitter_budget_model_and_scope(self):
        c=next(c for c in self.cases if c['id']=='adi-sampling-jitter-budget')
        text=json.dumps(c,ensure_ascii=False)
        for token in ['2021-10','2008-10','460.726600','76.9897','8.0986','不是时钟时间序列','尚未实现','不是整机实测']:
            self.assertIn(token,text)
        subprocess.run([sys.executable,str(ROOT/'test-jitter-model.py')],check=True,capture_output=True)
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
    def test_44_angle_interpolation_scope_and_model(self):
        c=next(c for c in self.cases if c['id']=='ti-sincos-angle-interpolation')
        text=json.dumps(c,ensure_ascii=False)
        for token in ['TIDUA05B','2015-06','2025-03','SPRA496','1998-12','ADA4571','参数已自动估准','3.191994278','2.066862239','0.43','实物阶段尚未执行','包内许可此次未审计']:
            self.assertIn(token,text)
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-angle-model.py')],text=True))
        self.assertEqual(result['samples'],4096)
        self.assertEqual(result['invalid_cases_rejected'],6)
        self.assertAlmostEqual(result['raw_max_error_deg'],3.191994278,8)
        self.assertAlmostEqual(result['raw_rms_error_deg'],2.066862239,8)
        self.assertLess(result['corrected_max_error_rad'],2e-15)
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
    def test_45_median_contract_and_original_model(self):
        c=next(c for c in self.cases if c['id']=='intel-median-stream-contract')
        text=json.dumps(c,ensure_ascii=False)
        for token in ['2021.10','790148','11/07/2023','1.16.0','B≤m<P','51','2 ms','非线性','坏块','实物阶段尚未执行','包内许可未审计']:
            self.assertIn(token,text)
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-median-model.py')],text=True))
        self.assertEqual(result['burst_peaks'],[0,0,100])
        self.assertEqual(result['step_delay_samples'],2)
        self.assertEqual(result['constant_majority_windows'],51)
        self.assertEqual(result['invalid_cases_rejected'],11)
        self.assertTrue(result['block_equivalence'])
        self.assertEqual(result['padding_first_values'],[1,10])
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        for bad in ['http://www.intel.com/a','https://www.intel.com.evil.example/a','https://www.intel.com@evil.example/a','https://www.intel.com:443/a']:
            with self.assertRaises(ValueError):self.renderer.url(bad,True)
    def test_46_interleaving_randomization_evidence_and_power_contract(self):
        c=next(c for c in self.cases if c['id']=='adi-interleaving-randomization')
        content=json.dumps(c,ensure_ascii=False)
        for token in ['49-07','2015-07','2016-09','2.5 GSPS','60 dBFS','58 dBFS',
                      '72 dBc','HD3','JESD204B scrambler','0.58489319246',
                      '57.830457','32是教学选择','不是dBc/Hz','没有原始采样记录',
                      '未模拟专有通道调度','该实物阶段尚未执行']:
            self.assertIn(token,content)
        self.assertEqual(c['last_verified'],'2026-10-30')
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        self.assertEqual({urlsplit(s['url']).hostname for s in c['sources']},{'www.analog.com'})
        self.assertIn('本站已运行原创功率账本及离线回归',self.html)
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-interleaving-model.py')],text=True))
        self.assertEqual(result['kind'],'original_power_budget_not_hardware_or_fft')
        self.assertEqual(result['invalid_cases_rejected'],14)
        self.assertEqual(result['before']['snr_dB'],60)
        self.assertEqual(result['after']['snr_dB'],58)
        self.assertEqual(result['before']['sfdr_dB'],result['after']['sfdr_dB'])
        self.assertEqual(result['before']['sinad_dB'],result['after']['sinad_dB'])
        self.assertAlmostEqual(result['il_to_base_noise_ratio'],10**.2-1,14)
        self.assertAlmostEqual(result['before']['sinad_dB'],57.830457107204666,12)
        self.assertTrue(result['allocation_conservation_checked'])
        self.assertTrue(result['bin_count_does_not_change_integrated_snr'])
        self.assertGreater(result['strong_single_line']['sfdr_after_dB'],result['strong_single_line']['sfdr_before_dB'])
        self.assertLess(result['small_residual_snr_loss_dB'],.05)
    def test_47_original_thirteen_case_objects_preserved(self):
        serialized=json.dumps(self.cases[:13],ensure_ascii=False,sort_keys=True).encode()
        self.assertEqual(hashlib.sha256(serialized).hexdigest(),'45ff9645ee9c7a0a6054725164a15cc72a9578b63c5f923500ee095a57753640')
    def test_48_reproduction_boundary_is_escaped(self):
        c=dict(self.cases[-1]);c['reproduction_boundary']='<img src=x onerror="bad">'
        rendered=self.renderer.render(c,14)
        self.assertIn('&lt;img src=x onerror=&quot;bad&quot;&gt;',rendered)
        self.assertNotIn('<img src=x',rendered)
    @unittest.skipUnless(BASE,'Pass --baseline DIR for preservation checks')
    def test_49_lockin_model_only_selects_by_stable_id(self):
        old=(BASE/'test-lockin-model.py').read_text()
        expected=old.replace("c=d['cases'][-1]","c=next(c for c in d['cases'] if c['id']=='microchip-lockin-continuity')")
        self.assertEqual(read('test-lockin-model.py'),expected)
    def test_50_dtmf_scope_source_conflicts_and_model(self):
        c=next(c for c in self.cases if c['id']=='ti-dtmf-validation-contract')
        content=json.dumps(c,ensure_ascii=False)
        for token in ['SPRA096A','2000-05','1996-06','1997-01','TMS320AC01',
                      '136点','120点','17 ms','32 ms','−4≤T≤8 dB','±9 Hz',
                      '13,715','11,510','2,205','0次响应','2次','不是完整音频到按键接收机',
                      '不是TI图5的逐状态复刻','未编译或执行','实物阶段']:
            self.assertIn(token,content)
        self.assertEqual(c['last_verified'],'2026-10-31')
        self.assertEqual({urlsplit(s['url']).hostname for s in c['sources']},{'www.ti.com'})
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        self.assertEqual(136/8000*1000,17)
        self.assertEqual(120/8000*1000,15)
        self.assertEqual((136+120)/8000*1000,32)
        self.assertEqual(sum([2205,684,8911,1878,37]),13715)
        self.assertEqual(13715-11510,2205)
        self.assertAlmostEqual(13715/.015/1e6,.9143333333333333)
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-dtmf-model.py')],text=True))
        self.assertEqual(result['kind'],'original_synthetic_teaching_model_not_TI_or_compliance_test')
        self.assertEqual(result['goertzel_dft_frequencies_checked'],12)
        self.assertLess(result['max_scaled_power_error'],1e-10)
        self.assertEqual(result['fixture_candidate']['digit'],'5')
        self.assertEqual(len(result['rejected_fixtures']),6)
        self.assertEqual(result['event_sequences_checked'],10)
        self.assertEqual(result['invalid_inputs_rejected'],18)
        self.assertEqual(result['timing']['two_window_span_ms'],32)
        self.assertTrue(result['boundary_tests_passed'])
        self.assertTrue(result['gap_requires_pause_rearm'])
    def test_51_original_fourteen_case_objects_preserved(self):
        serialized=json.dumps(self.cases[:14],ensure_ascii=False,sort_keys=True).encode()
        self.assertEqual(hashlib.sha256(serialized).hexdigest(),'6a806532066c4180cc8c12ac3dc566d9ec383fc72be38710f6959499ba967b54')
    def test_52_aec_freeze_scope_and_original_model(self):
        c=next(c for c in self.cases if c['id']=='ti-aec-double-talk-freeze')
        content=json.dumps(c,ensure_ascii=False)
        for token in ['SPRA162','1997-07','SPRA188','1997-04','v1.14.3',
                      '256 tap','32 ms','31.875 ms','超过200 ms','TCL','ERLE',
                      'ETSI-like','不是真实检测器','没有复刻这些活动检测旁路',
                      '0.09614975','0.46663449','13.71611','未编译或执行']:
            self.assertIn(token,content)
        self.assertEqual(c['last_verified'],'2026-11-01')
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        self.assertEqual({urlsplit(s['url']).hostname for s in c['sources']},{'www.ti.com','arm-software.github.io'})
        self.assertEqual(256/8000*1000,32)
        self.assertEqual(255/8000*1000,31.875)
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-aec-freeze-model.py')],text=True))
        self.assertEqual(result['kind'],'original_float_NLMS_oracle_gating_not_TI_reproduction')
        self.assertEqual(result['hand_step_weights'],[.5,.25])
        self.assertEqual(result['frozen_predictions'],[1,.5,2])
        self.assertEqual(result['invalid_inputs_rejected'],16)
        self.assertLess(result['doubletalk_freeze_echo_only_residual_mse'],1e-20)
        self.assertGreater(result['doubletalk_update_echo_only_residual_mse'],.001)
        self.assertGreater(result['doubletalk_update_coefficient_error_squared'],.001)
        self.assertLess(result['changed_path_resumed_last100_echo_residual_mse'],result['changed_path_frozen_last100_echo_residual_mse']*1e-8)
        self.assertTrue(result['zero_reference_energy_safe'])
        self.assertTrue(result['block_state_equivalence'])
        self.assertTrue(result['wrong_block_reset_detected'])
        ledger=result['independent_power_ledger']
        self.assertEqual(ledger['echo_only_ERLE_dB_both_conditions'],20)
        self.assertAlmostEqual(ledger['far_end_to_total_residual_TCL_dB_single_talk'],26.020599913279625)
        self.assertAlmostEqual(ledger['far_end_to_total_residual_TCL_dB_with_near_end'],13.716110699496886)
    def test_53_original_fifteen_case_objects_preserved(self):
        serialized=json.dumps(self.cases[:15],ensure_ascii=False,sort_keys=True).encode()
        self.assertEqual(hashlib.sha256(serialized).hexdigest(),'05b2db601901d9220dcc1e332740ad9c4353f4e2496ea7e7b3202b2b51f15ad9')
    def test_54_rational_src_scope_and_original_model(self):
        c=next(c for c in self.cases if c['id']=='adi-rational-src-phase-contract')
        content=json.dumps(c,ensure_ascii=False)
        for token in ['EE-183','2006-01-03','DS70668A','2011-09','ADSP-BF535',
                      'ADSP-BF533','VisualDSP++ 4.0','160/147','88或90个标量',
                      'p=(mM) mod L','q=floor(mM/L)','ceil(NL/M)','K≥L',
                      '第3页§1.5.3','2倍插值','多项式','9×44+45=441',
                      '264.6','未编译或执行','不是ADI或Microchip实现复现']:
            self.assertIn(token,content)
        self.assertEqual(c['last_verified'],'2026-11-02')
        self.assertEqual({urlsplit(s['url']).hostname for s in c['sources']},
                         {'www.analog.com','ww1.microchip.com','docs.scipy.org'})
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-rational-src-model.py')],text=True))
        self.assertEqual(result['kind'],'original_rational_polyphase_teaching_not_vendor_algorithm')
        self.assertEqual(result['phase_sequence'][:6],[0,2,1,0,2,1])
        self.assertEqual(result['q_sequence'][:6],[0,0,1,2,2,3])
        self.assertEqual(result['online_output_count'],17)
        self.assertEqual(result['tail_output_count'],3)
        self.assertEqual(result['full_output_count'],20)
        self.assertEqual(result['wrong_reset_output_count'],18)
        for actual,want in zip(result['hand_online_outputs'],[1/6,1/2,1,11/6,13/6]):
            self.assertAlmostEqual(actual,want,12)
        for actual,want in zip(result['hand_tail_outputs'],[5/3,1,1]):
            self.assertAlmostEqual(actual,want,12)
        self.assertEqual(result['unequal_phase_dc_gains'],[1.5,1,.5])
        self.assertEqual(result['unequal_phase_steady_output_cycle'],[1.5,.5,1])
        self.assertAlmostEqual(result['wrong_sum_one_steady_dc'],1/3,12)
        self.assertEqual(result['additional_direct_comparisons'],48)
        self.assertEqual(result['invalid_inputs_rejected'],13)
        self.assertTrue(result['invalid_push_state_preserved'])
        self.assertTrue(result['overflow_push_state_preserved'])
        self.assertTrue(result['history_only_loss_preserves_count_but_changes_values'])
        self.assertTrue(result['finish_idempotent'])
        count=result['44100_to_48000']
        self.assertEqual(count['mono_input_count'],441)
        self.assertEqual(count['mono_output_count'],480)
        self.assertEqual(count['wrong_sum_individual_ceilings'],481)
        self.assertEqual(count['stereo_interleaved_input_scalars'],882)
        self.assertEqual(count['stereo_interleaved_output_scalars'],960)
        self.assertEqual(count['per_block_counts'],[48]*10)
        self.assertAlmostEqual(result['100ppm_60s_input_drift_samples_arithmetic_only'],264.6,10)
    def test_55_original_sixteen_case_objects_preserved(self):
        serialized=json.dumps(self.cases[:16],ensure_ascii=False,sort_keys=True).encode()
        self.assertEqual(hashlib.sha256(serialized).hexdigest(),'65c83062c67e87e82985e0e7f5000bc17d3224ccd0d049db972d6624cd3f97f7')
    def test_56_vibration_velocity_scope_sources_and_original_model(self):
        c=next(c for c in self.cases if c['id']=='adi-vibration-velocity-band')
        content=json.dumps(c,ensure_ascii=False)
        for token in ['51-06','2017-06','2009-11-16','R2026b','R2024a',
                      'Fs/500','单频','S_v(f)=S_a(f)/(2πf)²','|H(f)|²',
                      'j2πf','1.599487','0.225079','0.159155','0.728671',
                      '0.447214','0.980581','98.0665','积分常数','重力投影',
                      '时间戳缺口','没有实现泄漏修正','尚未执行','未本站实物复现']:
            self.assertIn(token,content)
        self.assertEqual(c['last_verified'],'2026-11-03')
        self.assertEqual(c['status'],'待学习')
        self.assertEqual(c['reproduction_status'],'未本站实物复现')
        self.assertEqual({urlsplit(s['url']).hostname for s in c['sources']},
                         {'www.analog.com','www.onosokki.co.jp','www.mathworks.com'})
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        self.assertIn('engineering-cases.html#adi-vibration-chain',
                      [link['url'] for link in c['learning_links']])
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-vibration-velocity-model.py')],text=True))
        self.assertEqual(result['kind'],'original_band_limited_vibration_not_vendor_or_hardware')
        self.assertAlmostEqual(result['combined_mm_s_rms'],1.5994873825601217,12)
        self.assertAlmostEqual(result['wrong_total_rms_at_100hz_mm_s'],.22507907903927651,12)
        self.assertAlmostEqual(result['ideal_20_to_200hz_mm_s_rms'],.15915494309189535,12)
        self.assertAlmostEqual(result['first_order_highpass_mm_s_rms'],.7286713744699089,12)
        self.assertAlmostEqual(result['bias_1mg_10s_endpoint_mm_s'],98.0665,9)
        self.assertEqual(result['invalid_inputs_rejected'],36)
        self.assertEqual(result['phase_and_sample_grid_checks'],6)
        self.assertLess(result['max_waveform_error_m_s'],1e-14)
        self.assertLess(result['white_psd_quadrature_relative_error'],.0003)
        for key in ['parseval_and_psd_checked','integration_and_highpass_phase_checked',
                    'unknown_initial_velocity_not_recovered']:
            self.assertTrue(result[key])
    def test_57_vibration_source_hosts_remain_exact(self):
        c=next(c for c in self.cases if c['id']=='adi-vibration-velocity-band')
        for source in c['sources']:
            self.renderer.url(source['url'],True)
        for host in ['www.onosokki.co.jp','www.mathworks.com']:
            for bad in [f'https://{host}.evil.example/a',f'https://{host}@evil.example/a',
                        f'http://{host}/a',f'https://{host}:443/a',f'https://{host}/a\nx']:
                with self.assertRaises(ValueError):self.renderer.url(bad,True)
    def test_58_original_seventeen_cases_and_concurrent_work_preserved(self):
        serialized=json.dumps(self.cases[:17],ensure_ascii=False,sort_keys=True).encode()
        self.assertEqual(hashlib.sha256(serialized).hexdigest(),
                         '08ae3aa42cd9b07d35639627e27a0c1bd693b282f17106c739ef5de611bcc68f')
        articles=re.findall(r'<article class="case-study".*?</article>',self.html,re.S)
        self.assertEqual(len(articles),37)
        self.assertEqual(hashlib.sha256('\n'.join(articles[:17]).encode()).hexdigest(),
                         '2d91c9ea19cf5a3d802abea2fa73d9c1021335e891e2a4b1d9f4aa6b266e3172')
        # Pin unrelated exploration, notebook progress and styling from the current public baseline.
        preserved={
            # 基线含 12 月 14 日的双段回声文章，探索页另引入共用自评控件。
            'exploration-catalog.json':'332aec60583c49931f26ef4c4e16e7a04fe5ef4be22506856cf2066e43905631',
            'exploration.html':'95df2d09b72950dbf8e7931a4a76c2639c8af3d310d477ad67544f69cf41db46',
            'learning-profile.json':'67cb54a3c8824901db8901c756415b88fff7cbc6b541992ea00024af532445b6',
            'learning-progress.js':'7bd200ac584701a176f042540bbce2665ed5d04b6589dd809aeb85a354b4b4a6',
            'README-learning.md':'2acf18b13ed944a0dd11024d77b45b09f7b739c98df82b4f2d16b02e4ca251fd',
            'engineering-cases.css':'af689ad79de9e7b32bd1432c3b3cb7564393a1b34b066e5b2c0c4a69ac6f49dc',
        }
        for name,want in preserved.items():
            self.assertEqual(hashlib.sha256((ROOT/name).read_bytes()).hexdigest(),want,name)
    def test_59_original_eighteen_cases_preserved(self):
        self.assertEqual(hashlib.sha256(json.dumps(self.cases[:18],ensure_ascii=False,sort_keys=True).encode()).hexdigest(),'fe5bda332166e4d1d928da1d8d58a88751255fa832eb312b815a28b15d8d9920')
    def test_60_zero_phase_scope_and_model(self):
        c=next(c for c in self.cases if c['id']=='scipy-forward-backward-contract')
        self.assertEqual(c['id'],'scipy-forward-backward-contract')
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        text=json.dumps(c,ensure_ascii=False)
        for token in ['|H(e^jω)|²','−6.0206','4/9','未来','未本站实物复现','不使用 SciPy padding']:
            self.assertIn(token,text)
        subprocess.run([sys.executable,str(ROOT/'test-zero-phase-model.py')],check=True,capture_output=True)
    def test_61_order_tracking_scope_and_original_model(self):
        c=next(c for c in self.cases if c['id']=='ni-order-angle-resampling')
        self.assertEqual(c['id'],'ni-order-angle-resampling')
        self.assertEqual(c['last_verified'],'2026-11-05')
        self.assertEqual({urlsplit(s['url']).hostname for s in c['sources']},{'www.ni.com','www.mathworks.com'})
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        content=json.dumps(c,ensure_ascii=False)
        for token in ['2024-09-12','2025-12-02','R2026b','R2015b','R2016b','1920','k=90','1/30','32 阶','25 阶','600 Hz','400 Hz','0.01725569','2.970297','尚未执行','没有实现实际脉冲解码']:
            self.assertIn(token,content)
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-order-tracking-model.py')],text=True))
        self.assertEqual(result['kind'],'original_order_tracking_arithmetic_not_NI_MATLAB_or_hardware')
        self.assertEqual(result['angular_samples'],1920)
        self.assertEqual(result['order_bin'],90)
        self.assertEqual(result['total_revolutions'],30)
        self.assertEqual(result['invalid_inputs_rejected'],19)
        self.assertTrue(result['dc_nyquist_endpoint_scaling_checked'])
        self.assertAlmostEqual(result['ideal_three_order_rms'],1/math.sqrt(2),12)
        self.assertEqual(result['angular_nyquist_order'],32)
        self.assertEqual(result['time_nyquist_at_max_speed_order'],25)
        self.assertAlmostEqual(result['ideal_three_order_peak_amplitude'],1,12)
        self.assertLess(result['neighbor_bin_max'],1e-13)
        self.assertAlmostEqual(result['linear_interpolation_max_error'],.017255689816947473,12)
        self.assertLess(result['refined_interpolation_max_error'],.0011)
        self.assertEqual(result['fixed_100hz_order_range'],[10,5])
    def test_62_original_nineteen_case_objects_and_articles_preserved(self):
        self.assertEqual(hashlib.sha256(json.dumps(self.cases[:19],ensure_ascii=False,sort_keys=True).encode()).hexdigest(),'3931bce240c628635b92b034084fb56f948c45e66ad1d198fcfd950cecd7e21c')
        articles=re.findall(r'<article class="case-study".*?</article>',self.html,re.S)
        self.assertEqual(hashlib.sha256('\n'.join(articles[:19]).encode()).hexdigest(),'c4841aff3dea3a4c1627be9819b243e4fdd1699eb481a216eda550b663a921cd')
    def test_63_fft_block_scope_sources_and_original_model(self):
        c=next(c for c in self.cases if c['id']=='mathworks-fft-block-convolution')
        self.assertEqual(c['last_verified'],'2026-11-08')
        self.assertEqual(c['status'],'待学习')
        self.assertEqual(c['reproduction_status'],'未本站实物复现')
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])
        self.assertEqual({urlsplit(s['url']).hostname for s in c['sources']},
                         {'www.mathworks.com','docs.scipy.org'})
        self.assertEqual([s['url'] for s in c['sources']],[
            'https://www.mathworks.com/help/dsp/ug/overlap-add-save.html',
            'https://www.mathworks.com/help/dsp/ref/dsp.frequencydomainfirfilter-system-object.html',
            'https://docs.scipy.org/doc/scipy-1.16.2/reference/generated/scipy.signal.oaconvolve.html'])
        content=json.dumps(c,ensure_ascii=False)
        for token in ['R2026b','R2017b','1.16.2','1.4.0','B=N−M+1','B+M−1',
                      'M−1','NumLen+1','两处不一致','h=[1,2,3,2,1]/9',
                      '3 ms','11 ms','群延迟','4 点','7 点','378','31 项',
                      'O(N²)','same','居中截取','未执行 MATLAB','尚未执行']:
            self.assertIn(token,content)
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-fft-block-model.py')],text=True))
        self.assertEqual(result['kind'],'original_bounded_DFT_block_convolution_not_MATLAB_SciPy_or_hardware')
        self.assertEqual(result['direct_comparisons'],378)
        self.assertLess(result['max_absolute_error'],1e-12)
        self.assertEqual(result['invalid_inputs_rejected'],31)
        self.assertEqual(result['block_size'],4)
        self.assertEqual(result['online_count_for_11_inputs'],8)
        self.assertEqual(result['finish_count_for_11_inputs'],7)
        self.assertEqual(result['full_count_for_11_inputs'],15)
        self.assertEqual(result['fir_group_delay_samples'],2)
        self.assertEqual(result['first_sample_gather_wait_ms_at_1khz'],[3,11])
        self.assertEqual(result['documented_MATLAB_latency_samples_arithmetic_only'],[4,12])
        for actual,want in zip(result['circular_wrap_first_four'],[2/9,3/9,2/9,1/9]):
            self.assertAlmostEqual(actual,want,11)
        for key in ['packet_state_invariance','reset_negative_control','invalid_packet_atomic',
                    'finish_idempotent','channel_isolation','normalization_checked',
                    'not_a_fast_FFT_or_timing_benchmark']:
            self.assertTrue(result[key])
    def test_64_original_twenty_case_objects_and_articles_preserved(self):
        self.assertEqual(hashlib.sha256(json.dumps(self.cases[:20],ensure_ascii=False,sort_keys=True).encode()).hexdigest(),
                         '6c4acdf8bdac690eab4189149ea5e0dc74dc44fb28ee760becedbfd53607a1d4')
        articles=re.findall(r'<article class="case-study".*?</article>',self.html,re.S)
        self.assertEqual(len(articles),37)
        self.assertEqual(hashlib.sha256('\n'.join(articles[:20]).encode()).hexdigest(),
                         '2d03814ec8ffb68cf5d484b93ea94e113ecdd44db729e377001ca8f0402ad3a2')
    @unittest.skipUnless(BASE,'Pass --baseline DIR for preservation checks')
    def test_65_exact_release_file_scope(self):
        previous={p.name for p in BASE.iterdir() if p.is_file()}
        current={p.name for p in ROOT.iterdir() if p.is_file()}
        self.assertEqual(previous-current,set())
        self.assertEqual(current-previous,set())
        self.assertEqual({name for name in previous if (ROOT/name).read_bytes()!=(BASE/name).read_bytes()},
                         {'engineering-cases.json','engineering-cases.html',
                          'build-engineering-cases.py','test-engineering-cases.py'})
    def test_66_original_twenty_one_preserved(self):
        self.assertEqual(hashlib.sha256(json.dumps(self.cases[:21],ensure_ascii=False,sort_keys=True).encode()).hexdigest(),'f9f825bb2a3a8525abdc1d68b20a8b058a5167659bfc7555f879bf7685cf1561')
        articles=re.findall(r'<article class="case-study".*?</article>',self.html,re.S)
        self.assertEqual(hashlib.sha256('\n'.join(articles[:21]).encode()).hexdigest(),'d95c8ffe79ef83175c41069f18e5de843520e3c3f0db4dba564ca4f99b592dd7')
    def test_67_frf_contract(self):
        c=next(c for c in self.cases if c['id']=='ni-frf-coherence-acceptance')
        self.assertEqual(c['id'],'ni-frf-coherence-acceptance')
        self.assertEqual(c['last_verified'],'2026-11-10')
        for token in ['单段','0.8','2.5','1.6','−36°','1 ms','R2026b','未执行']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-frf-coherence-model.py')],text=True))
        self.assertEqual(result['kind'],'original_spectral_arithmetic_not_vendor_or_hardware')
        self.assertGreaterEqual(result['checks'],100)
        self.assertTrue(result['single_segment_degeneracy'])
        self.assertTrue(result['noise_location_and_phase_checked'])
    def test_68_previous_twenty_two_preserved(self):
        self.assertEqual(hashlib.sha256(json.dumps(self.cases[:22],ensure_ascii=False,sort_keys=True).encode()).hexdigest(),'f679b21bb544d7d7d1eb61aa4e2b9959dded3fd75a492b937f1ec5b2536ae5d2')
    def test_69_fir_q15_contract_and_model(self):
        c=next(c for c in self.cases if c['id']=='arm-fir-q15-headroom')
        self.assertEqual(c['id'],'arm-fir-q15-headroom')
        for token in ['2415919104','−1879048192','1073709056','ARM_MATH_DSP','72 字节','Apache-2.0','未下载、编译或执行']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-fir-q15-model.py')],text=True))
        self.assertGreaterEqual(result['checks'],100)
        self.assertEqual(result['kind'],'original_integer_model_not_CMSIS_or_hardware')
        for source in c['sources']:self.renderer.url(source['url'],True)
        with self.assertRaises(ValueError):self.renderer.url('https://github.com/ARM-software/CMSIS-DSP/blob/main/LICENSE',True)
    def test_70_previous_twenty_three_preserved(self):
        self.assertEqual(hashlib.sha256(json.dumps(self.cases[:23],ensure_ascii=False,sort_keys=True).encode()).hexdigest(),'b61f981fd7ac1df384574d199349f5920333c319f3b8a29ebcc68a052a9061bc')
        articles=re.findall(r'<article class="case-study".*?</article>',self.html,re.S)
        self.assertEqual(hashlib.sha256('\n'.join(articles[:23]).encode()).hexdigest(),'1204c9140b62ca149b46d130ab3d742f411c428363ceec604cb9ac081f32a07c')
    def test_71_tilt_model_and_contract(self):
        c=self.cases[23]
        self.assertEqual(c['id'],'adi-static-tilt-calibration')
        for token in ['十二参数','5.710593','模长','固定温度','QR/SVD','未本站实物复现']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-tilt-calibration-model.py')],text=True))
        self.assertEqual(result['kind'],'original_static_tilt_not_vendor_or_hardware')
        self.assertGreaterEqual(result['checks'],1000)
        self.assertEqual(result['rejected'],6)
        self.assertLess(result['max_affine_error'],1e-12)
        self.assertTrue(result['rotation_norm_blind_spot'])
        self.assertTrue(result['planar_reference_rejected'])
    @unittest.skipUnless(BASE,'Pass --baseline DIR for preservation checks')
    def test_72_existing_objects_and_articles_preserved(self):
        previous=json.loads((BASE/'engineering-cases.json').read_text())['cases']
        self.assertEqual(len(previous),36)
        self.assertEqual(self.cases[:-1],previous)
        prevhtml=(BASE/'engineering-cases.html').read_text()
        pattern=r'<article class="case-study".*?</article>'
        self.assertEqual(re.findall(pattern,self.html,re.S)[:-1],re.findall(pattern,prevhtml,re.S))
    def test_73_eqep_freshness_contract_and_model(self):
        c=self.cases[24]
        self.assertEqual(c['id'],'ti-eqep-speed-freshness')
        for token in ['1.5 rpm','0.75 rpm','1.28 s','295 < speedRPMFR < 305','100 ms 转为无效','未下载、编译或执行']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-eqep-speed-model.py')],text=True))
        self.assertEqual(result['kind'],'original_edge_model_not_vendor_or_hardware')
        self.assertGreaterEqual(result['checks'],2500)
        self.assertTrue(result['zero_net_motion'])
        self.assertEqual(result['stale_boundary_ms'],100)
    def test_74_envelope_band_contract(self):
        c=self.cases[25]
        self.assertEqual(c['id'],'mathworks-bearing-envelope-band')
        for token in ['R2017b','760、800、840','0.08','0 ≤ m < 1','未下载、编译或执行']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-envelope-model.py')],text=True))
        self.assertEqual(result['kind'],'original_AM_not_vendor_or_hardware')
        self.assertGreaterEqual(result['checks'],121)
        self.assertTrue(result['narrow_band_loses_modulation'])
    def test_75_harmonic_gain_boundary(self):
        c=self.cases[26]
        self.assertEqual(c['id'],'adi-harmonic-gain-compensation')
        for token in ['2017-11','2025-07','8.1633%','8.8889%','0.00625','未下载、编译或执行','不是 ADE9000']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        result=json.loads(subprocess.check_output([sys.executable,str(ROOT/'test-harmonic-gain-model.py')],text=True))
        self.assertEqual(result['kind'],'original_gain_model_not_vendor_or_hardware')
        self.assertGreaterEqual(result['checks'],331)
        self.assertAlmostEqual(result['corrected_thd'],.1)
        self.assertAlmostEqual(result['raw_thd'],.08/.98)
        self.assertAlmostEqual(result['input_equivalent_error'],.005/.8)
    def test_76_pole_positions_and_exact_integer_preflight(self):
        c=next(c for c in self.cases if c['id']=='arm-q15-biquad-unit-pole')
        self.assertEqual(c['id'],'arm-q15-biquad-unit-pole')
        r=Fraction(99251,100000)
        self.assertLess(r,1)
        def scale(D):
            return round(2*r*D),round(-r*r*D),round((1-r)**2*D)
        def margins(D,A,B):
            return D-A-B,D+A-B,D+B
        D=16384
        A,B,C=scale(D)
        self.assertEqual((A,B,C),(32523,-16139,1))
        self.assertEqual(margins(D,A,B),(0,65046,245))
        for x in (Fraction(1),Fraction(16139,D)):
            self.assertEqual(D*x*x-A*x-B,0)
        self.assertNotEqual(C,0)  # The numerator does not cancel the DC pole.
        self.assertEqual(margins(D,A-1,B),(1,65045,245))
        q=1<<30
        qa,qb,qc=scale(q)
        self.assertEqual((qa,qb,qc),(2131398995,-1057717409,60237))
        self.assertEqual(margins(q,qa,qb),(60238,4262858228,16024415))
        for a in range(-100,101,2):
            for b in range(-81,82,3):
                # Compare the integer test with independently evaluated quadratic roots.
                p=cmath.sqrt(a*a+4*32*b)
                max_abs=max(abs((a+p)/64),abs((a-p)/64))
                self.assertEqual(min(margins(32,a,b))>0,max_abs<1-1e-12,(a,b))
        for token in ('65046','4262858228','60237/60238','第 981 拍','前 2000 拍','未本站实物复现'):
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
    def test_77_explicit_state_truncation_and_saturation_model(self):
        # Python floor division models the stated example, not a CMSIS execution trace.
        def run(X,N=2000):
            u=v=0
            ys=[]
            clip=[]
            for n in range(1,N+1):
                unbounded=(X+32523*u-16139*v)//16384
                y=max(-32768,min(32767,unbounded))
                if y!=unbounded:clip.append(n)
                ys.append(y)
                u,v=y,u
            return ys,clip
        self.assertEqual(run(8192),([0]*2000,[]))
        ys,clip=run(-8192)
        self.assertEqual(clip[0],981)
        self.assertGreater(ys[979],-32768)
        self.assertEqual(ys[980],-32768)
        self.assertTrue(any(run(32767,16)[0]))

    def test_78_torn_calibration_fixture_crc_and_independent_reference(self):
        # Explicit byte format and reference constants, not vendor persistence code.
        fixture=[(7,1,1000,0xB2FFA5CC),(7,2,2000,0xA04B6377),
                 (8,1,1100,0xBE9359D4),(8,2,2200,0x5037ABBD)]
        for g,k,n,crc in fixture:
            raw=bytes((g,k))+n.to_bytes(2,'little')
            self.assertEqual(zlib.crc32(raw),crc)
            for bit in range(32):
                corrupt=(int.from_bytes(raw,'little')^(1<<bit)).to_bytes(4,'little')
                self.assertNotEqual(zlib.crc32(corrupt),crc)
        def interpolation(pair,raw=1650):
            lo,hi=pair
            return Fraction(1000*(raw-lo),hi-lo)
        self.assertEqual(interpolation((1000,2000)),650)
        self.assertEqual(interpolation((1100,2200)),500)
        self.assertEqual(interpolation((1100,2000)),Fraction(5500,9))
        self.assertEqual(interpolation((1000,2200)),Fraction(1625,3))
        for pair in [(1100,2000),(1000,2200)]:
            self.assertTrue(0<interpolation(pair)<1000)
            self.assertNotIn(interpolation(pair),[650,500])
        case=next(x for x in self.cases if x['id']=='two-point-calibration-generation')
        for label in ['0xB2FFA5CC','0xA04B6377','0xBE9359D4','0x5037ABBD','611.111','541.666','未本站实物复现']:
            self.assertIn(label,json.dumps(case,ensure_ascii=False))
    def test_79_restore_complete_committed_generation_in_original_model(self):
        # Abstract image: only records already durable are in the list. Commits are
        # separate facts here; this is not evidence for any hardware or backend.
        L7=(7,1,1000);H7=(7,2,2000);L8=(8,1,1100);H8=(8,2,2200)
        def recover(durable,commits):
            for g in sorted(commits,reverse=True):
                matches=[r for r in durable if r[0]==g]
                ls=[r[2] for r in matches if r[1]==1]
                hs=[r[2] for r in matches if r[1]==2]
                if len(matches)==2 and len(ls)==len(hs)==1 and 0<=ls[0]<hs[0]<4096:
                    return g,ls[0],hs[0]
            return None
        for first,last in [(L8,H8),(H8,L8)]:
            old=[L7,H7]
            self.assertEqual(recover(old,{7}), (7,1000,2000))
            self.assertEqual(recover(old+[first],{7}), (7,1000,2000))
            self.assertEqual(recover(old+[first,last],{7}), (7,1000,2000))
            self.assertEqual(recover(old+[first,last],{7,8}), (8,1100,2200))
        for image in [[H7,L8],[L7,H8],[L8,L8],[L8,(8,2,1100)],[L8,(8,2,4096)]]:
            self.assertIsNone(recover(image,{7,8}))
        self.assertEqual(recover([L7,H7,L8],{7,8}),(7,1000,2000))
    def test_80_pinned_persistence_document_links(self):
        c=next(x for x in self.cases if x['id']=='two-point-calibration-generation')
        self.assertEqual(c['id'],'two-point-calibration-generation')
        for link in c['sources']:self.renderer.url(link['url'],True)
        restricted=[x['url'] for x in c['sources'] if urlsplit(x['url']).hostname in
                    {'raw.githubusercontent.com','onlinedocs.microchip.com'}]
        self.assertEqual(len(restricted),2)
        for link in restricted:
            for bad in [link+'?different=1',link+'#different',link.replace('https:','http:')]:
                with self.assertRaises(ValueError):self.renderer.url(bad,True)
        self.assertIn('待学习',c['status'])

    def test_81_compact_event_can_hide_whole_wraps(self):
        period=1<<32
        now=2*period+20000
        edge=now-60000
        word=lambda x:(x%period).to_bytes(4,'little').hex(' ').upper()
        self.assertEqual(word(now),'20 4E 00 00')
        self.assertEqual(word(edge),'C0 63 FF FF')
        for n in range(3):
            old=edge-n*period
            self.assertEqual(word(old),word(edge))
            self.assertEqual((now-old)%period,60000)
            self.assertEqual(now-old,(60000,4295027296,8589994592)[n])
            self.assertEqual((now-(now-n*period))%period,0)
        self.assertEqual(word(now+200000),'60 5B 03 00')
        self.assertEqual((now+200000-edge)%period,260000)
    def test_82_compact_event_external_evidence_boundary(self):
        # Decisions under a promised bound, not deduced from the key or frame.
        def age(now,edge,*,same_clock,has_event,has_independent_bound):
            return ((now-edge)&0xffffffff if same_clock and has_event and has_independent_bound else None)
        self.assertEqual(age(20000,0xffff63c0,same_clock=True,has_event=True,has_independent_bound=True),60000)
        for i in range(3):
            flags=[True]*3;flags[i]=False
            self.assertIsNone(age(20000,0xffff63c0,**dict(zip(
                ('same_clock','has_event','has_independent_bound'),flags))))
        for now in [0,1,0xfffffffe,0xffffffff,0x100000000]:
            for expected in [0,1,2,60000,0x7fffffff,0xffffffff]:
                self.assertEqual(age(now,now-expected,same_clock=True,has_event=True,
                                     has_independent_bound=True),expected)
    def test_83_vendor_sources_and_no_hardware_overclaim(self):
        c=next(c for c in self.cases if c['id']=='beckhoff-el5131-timestamp-epoch')
        for term in ['0x6000:16','0x1A08','0x1A09','4,295,027,296 ns','事件年龄未知','未在终端、控制器或实物上执行']:
            self.assertIn(term,json.dumps(c,ensure_ascii=False))
        for source in c['sources']:
            u=source['url'];self.renderer.url(u,True)
            for bad in [u.replace('https:','http:'),u.split('#')[0]+'?other=1',
                        u.replace('beckhoff.com','beckhoff.com.evil.test')]:
                with self.assertRaises(ValueError):self.renderer.url(bad,True)


    def test_84_fmac_impulse_release_ages_and_tail(self):
        x=[0]*29
        x[8]=16000
        h=[Fraction(w,16) for w in (1,4,6,4,1)]
        y=[sum(h[k]*x[n-k] for k in range(min(5,n+1))) for n in range(len(x))]
        self.assertEqual([i for i,v in enumerate(y) if v],[8,9,10,11,12])
        self.assertEqual(y[8:13],[1000,4000,6000,4000,1000])
        peak=y.index(max(y))
        for B,publish,age,extra,worst,count in [(1,1000,200,0,0,29),(4,1100,300,100,300,28),(8,1500,700,500,700,24)]:
            pending=[];dispatch={}
            for i in range(len(x)):
                pending.append(i)
                if len(pending)==B:
                    dispatch.update((index,i*100) for index in pending)
                    pending.clear()
            self.assertEqual((dispatch[peak],dispatch[peak]-800,dispatch[peak]-peak*100,max(t-i*100 for i,t in dispatch.items()),len(dispatch)),(publish,age,extra,worst,count))
        for B in range(1,13):
            for n in range(32):
                self.assertEqual((B-1-n%B)*100,(((n//B)+1)*B-1-n)*100)
        self.assertEqual([B for B in range(1,9) if (B-1)*100+50<=250],[1,2,3])
        self.assertEqual([B for B in range(1,9) if (B-1)*100+50<250],[1,2])

    def test_85_fmac_boundary_navigation_and_sources(self):
        c=next(c for c in self.cases if c['id']=='st-fmac-fir-output-age')
        for term in ['2048','FULL_WM','EMPTY_WM','START=0','t_use','1500 µs','700 µs','29/28/24','未在 STM32G474 上执行']:
            self.assertIn(term,json.dumps(c,ensure_ascii=False))
        self.assertIn('engineering-cases.html#st-fmac-fir-output-age',Doc(read('hardware-filters.html')).links)
        for src in c['sources']:
            url=src['url'];self.renderer.url(url,True)
            with self.assertRaises(ValueError):self.renderer.url(url.replace('#page=', '?page='),True)


    def test_86_amr_observation_period_and_missing_samples(self):
        # Original exact integer model, no vendor implementation/hardware.
        P=180
        def candidates(a,b,B):
            if B is None:return None
            d=b-a
            return sorted(d+k*P for k in range(-5,6) if abs(d+k*P)<=B)
        self.assertEqual([t%P for t in [170,206,242,278]],[170,26,62,98])
        self.assertEqual([candidates(a,b,38) for a,b in zip([170,26,62],[26,62,98])],[[36],[36],[36]])
        self.assertEqual(candidates(170,98,110),[-72,108])
        self.assertEqual(candidates(40,40,110),[0])
        self.assertEqual(candidates(10,100,90),[-90,90])
        self.assertEqual(candidates(0,80,38),[])
        self.assertIsNone(candidates(0,10,None))
        self.assertEqual(Fraction(90-2,36),Fraction(22,9))
        self.assertEqual(Fraction(180-2,36),Fraction(89,18))
        self.assertEqual((170+36+36,62),(242,62))
        self.assertEqual(10%P,190%P)
        for a in range(P):
            for true_delta in range(-72,73):
                for ea,eb in [(-1,1),(1,-1),(0,0)]:
                    b=(a+true_delta+eb)%P
                    ans=candidates((a+ea)%P,b,74)
                    self.assertEqual(ans,[true_delta+eb-ea])
        # For any residue at B below half period at most one candidate; exactly half admits a tie.
        for b in range(P):
            self.assertLessEqual(len(candidates(0,b,89)),1)
        self.assertEqual(len(candidates(0,90,90)),2)
    def test_87_amr_source_scope_and_links(self):
        c=next(c for c in self.cases if c['id']=='adi-amr-unwrap-gap-contract')
        for term in ['180°','90°','6000 rpm','−72°','+108°','2ε','22/9','参考','未在 ADA4571']:
            self.assertIn(term,json.dumps(c,ensure_ascii=False))
        self.assertEqual({urlsplit(x['url']).hostname for x in c['sources']},{'www.analog.com','www.mathworks.com'})
        for src in c['sources']:
            self.renderer.url(src['url'],True)
        self.assertIn('#adi-amr-unwrap-gap-contract',self.doc.links)
        self.assertNotIn(c['id'],[p['id'] for p in self.catalog['projects']])


    def test_88_daec_independent_trajectory(self):
        F=Fraction
        tau=F(200,10**6); W=F(800,10**6); H=F(50,10**6)
        for a in range(-1000000,1000001,10000):
            for n in (0,200,800,1600):
                w=F(n or 1,10**6)
                th=lambda t:F(100)+18000*t+F(a,2)*t*t
                v=(th(0)-th(-w))/w
                pred=th(0)+v*tau
                self.assertEqual(th(tau)-pred,F(a,2)*tau*(tau+w))
                self.assertEqual(th(tau+H)-pred,F(a,2)*tau*(tau+w)+(18000+a*tau)*H+F(a,2)*H*H)
        a=1000000
        th=lambda t:F(100)+18000*t+F(a,2)*t*t
        self.assertEqual(th(tau),F('103.62'))
        self.assertEqual((th(0)-th(-W))/W,17600)
        self.assertEqual(th(0)+17600*tau,F('103.52'))
        self.assertEqual(th(tau+H)-F('103.52'),F('1.01125'))
        self.assertEqual(F(a,2)*tau*(tau+F(200,10**6)),F('.04'))
        self.assertEqual(F('0.1')/(tau*(tau+W)),500000)
        self.assertEqual(F('0.1')/(a*tau)-tau,F(300,10**6))
    def test_89_daec_sources_and_boundaries(self):
        c=self.cases[32]
        self.assertEqual(c['id'],'ams-daec-acceleration-budget')
        for token in ['0x3FFE','0x3FFF','250 ns','0.175°','25 krad/s²','1.01125°','未使用 AS5047D','500000']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        for src in c['sources']:
            self.renderer.url(src['url'],True)
            with self.assertRaises(ValueError):self.renderer.url(src['url'].replace('#page=','?page='),True)
        self.assertIn('#ams-daec-acceleration-budget',self.doc.links)


    def test_90_dither_phase_and_quantization(self):
        F=Fraction
        quant=lambda x:max(0,min(1023,math.floor(x+F(1,2))))
        d=[F(2*i-15,32) for i in range(16)]
        self.assertEqual(sum(d),0)
        def samples(x,s,phase):
            return [quant(x+d[(phase+s*i)%16]) for i in range(16)]
        x=F('400.25')
        for s,phase,total in [(0,0,6400),(0,15,6416),(1,0,6404)]:
            self.assertEqual(sum(samples(x,s,phase)),total)
        self.assertEqual(sum(samples(x,1,0))>>2,1601)
        self.assertEqual((sum(samples(x,1,0))>>4)*4,1600)
        x=F('400.125')
        self.assertEqual(sum(samples(x,1,0)),6402)
        for phase in range(4):
            self.assertEqual(sum(samples(x,4,phase)),6400 if phase<2 else 6404)
        for s in range(16):
            for phase in range(16):
                phases=[(phase+s*i)%16 for i in range(16)]
                self.assertEqual(len(set(phases)),16//math.gcd(16,s))
                if math.gcd(16,s)==1:self.assertEqual(sum(d[i] for i in phases),0)
        for k in [1,400,1000]:
            for p in range(256):
                x=k+F(p,256)
                raw=F(sum(samples(x,1,0)),16)
                self.assertLessEqual(abs(raw-x),F(1,32))
                self.assertLessEqual(abs(F(sum(samples(x,1,0))>>2,4)-x),F(1,32)+F(3,16))
        self.assertEqual(samples(F('1023.75'),1,0),[1023]*16)
        self.assertEqual(samples(F('-.25'),1,0),[0]*16)
        self.assertEqual(16*1023,16368)
        self.assertEqual(16*4095,65520)
    def test_91_dither_content_contract(self):
        c=self.cases[33]
        self.assertEqual(c['id'],'microchip-oversampling-dither-phase')
        for token in ['6404','1601','400.125','6.25 kS/s','75 µs','12.04 dB','未使用 ATtiny817','DS00002572C','gcd(16,s)']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        for src in c['sources']:self.renderer.url(src['url'],True)
        self.assertIn('#microchip-oversampling-dither-phase',self.doc.links)


    def test_92_pwm_rc_budget_independent_recurrence(self):
        import math
        V=3.3
        def closed(f,tau,d):
            a=math.exp(-d/f/tau);b=math.exp(-(1-d)/f/tau)
            hi=V*(1-a)/(1-a*b)
            return hi*(1-b)
        for f in [10000,20000,40000,100000]:
            for tau in [.000849123,.000953,.001058783]:
                vals=[]
                for k in range(101):
                    d=k/100
                    a=math.exp(-d/f/tau);b=math.exp(-(1-d)/f/tau)
                    x=0
                    for _ in range(math.ceil(35*tau*f)):
                        y=V+(x-V)*a;x=y*b
                    ripple=y-x
                    self.assertAlmostEqual(ripple,closed(f,tau,d),places=11)
                    vals.append(ripple)
                self.assertAlmostEqual(max(vals),V*math.tanh(1/(4*f*tau)),places=11)
        self.assertAlmostEqual(closed(20000,.000953,.5)*1000,43.281883092,places=6)
        self.assertLess(closed(20000,.000849123,.5),.05)
        self.assertLess(.001058783*math.log(100),.005)
        self.assertGreater(1/(4*10000*math.atanh(.05/3.3)),.005/math.log(100))
        self.assertGreater(3.3*100000/48e6,.005)
        self.assertAlmostEqual(math.log(100)/(4*.005*math.atanh(.05/3.3)),15195.8986208,places=5)
        self.assertAlmostEqual(math.log(100)/(4*.005*math.atanh(.025/3.3)),30393.5418201,delta=.1)
        self.assertLess(closed(40000,.000849123,.5),.025)
        for f in [10000,20000,100000]:
            a=math.exp(-.3/f/.000953);b=math.exp(-.7/f/.000953)
            x1,x2=0.,3.3
            for n in range(1,100):
                x1=(V+(x1-V)*a)*b;x2=(V+(x2-V)*a)*b
                self.assertAlmostEqual(x2-x1,3.3*math.exp(-n/f/.000953),places=12)
    def test_93_pwm_rc_case_contract(self):
        c=self.cases[34]
        self.assertEqual(c['id'],'ti-pwm-rc-ripple-settling-budget')
        for token in ['1.650 ms','0.953 ms','48.58 mV','4.876 ms','1.375 mV','6.875 mV','SPRAA88A','未编译或执行','相对稳态轨迹']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        self.assertIn('#ti-pwm-rc-ripple-settling-budget',self.doc.links)

    def test_94_variance_binary32_independent_model(self):
        import struct
        f=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
        def naive(x):
            total=q=0.
            for a in x:
                a=f(a);total=f(total+a);q=f(q+f(a*a))
            m=f(total/len(x))
            return f(f(f(q/len(x))-f(m*m))*f(len(x)/(len(x)-1)))
        def two_pass(x):
            x=list(map(f,x)); total=0.
            for a in x:total=f(total+a)
            m=f(total/len(x));s=0.
            for a in x:
                d=f(a-m);s=f(s+f(d*d))
            return f(s/(len(x)-1))
        def integer(x,r):
            n=len(x)
            if n<2:raise ValueError('insufficient samples')
            d=[a-r for a in x];S=sum(d);Q=sum(a*a for a in d)
            return Fraction(n*Q-S*S,n*(n-1))
        self.assertAlmostEqual(math.sqrt(32/31),1.016001,places=6)
        for b,expected in [(2048,0.5161290168762207),(4096,0.),(8192,0.),(1000000,-202950.1875)]:
            x=[b-1,b+1]*16
            self.assertEqual(naive(x),expected)
            self.assertEqual(two_pass(x),f(32/31))
            self.assertEqual(integer(x,b),Fraction(32,31))
            self.assertEqual(integer(x,x[0]),Fraction(32,31))
        self.assertEqual(f(2**25+1),f(2**25-1))
        self.assertEqual(two_pass([2**25-1,2**25+1]),0.)
        self.assertEqual(integer([2**25-1,2**25+1],2**25),2)
        self.assertEqual(integer([8190,8194]*16,8192),Fraction(128,31))
        for x in [[],[1]]:
            with self.assertRaises(ValueError):integer(x,32768)
        for x in [[0]*1024,[65535]*1024,[0,65535]*512,list(range(1024))]:
            d=[a-32768 for a in x];S=sum(d);Q=sum(a*a for a in d);N=len(x)
            self.assertLessEqual(abs(S),2**25);self.assertLessEqual(Q,2**40)
            self.assertLessEqual(N*Q,2**50);self.assertLessEqual(S*S,2**50)
            mean=Fraction(sum(x),N)
            oracle=sum((Fraction(a)-mean)**2 for a in x)/(N-1)
            self.assertEqual(integer(x,32768),oracle)
            self.assertGreaterEqual(integer(x,32768),0)
        self.assertEqual(1024*32768**2,2**40)
        self.assertEqual(1024**2*32768**2,2**50)
        self.assertEqual(1024*2,2048);self.assertEqual(1024*4,4096)
    def test_95_variance_content_contract(self):
        c=next(c for c in self.cases if c['id']=='arm-f32-noise-variance-cancellation')
        self.assertEqual(c['id'],'arm-f32-noise-variance-cancellation')
        for token in ['8191','8193','1.032258','−202950.1875','2²⁵','NQ−S²','2⁵⁰','数据不足','未下载、编译或执行','两遍']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        self.assertEqual(len(c['sources']),4)
        self.assertTrue(all('/v1.17.1/' in s['url'] for s in c['sources']))
        self.assertIn('#arm-f32-noise-variance-cancellation',self.doc.links)


    def test_96_iir_state_quantization_independent_model(self):
        # Exact integers, no vendor filter, no MCU or hardware. Treat negative
        # quotient explicitly; Python // alone is not C truncation-toward-zero.
        def trunc(n,d=16):return (abs(n)//d)*(-1 if n<0 else 1)
        def near(n,d=16):return ((abs(n)+d//2)//d)*(-1 if n<0 else 1)
        def run(xs,y0,mode,r0=0):
            y=y0*256 if mode=='wide' else y0
            r=r0; trace=[]
            for x in xs:
                if mode=='round': y=near(x+15*y)
                elif mode=='trunc': y=trunc(x+15*y)
                elif mode=='wide': y=near(x*256+15*y)
                elif mode=='floor': y=(x+15*y)//16
                else:
                    a=x-y+r;q=trunc(a);r=a-16*q;y+=q
                    self.assertLessEqual(abs(r),15)
                    self.assertLessEqual(abs(a),65550)
                output=near(y,256) if mode=='wide' else y
                trace.append((output,y,r))
                self.assertTrue(-32768<=output<=32767)
            return trace
        z=lambda n:[0]*n
        def first(trace,target):return next((i+1 for i,v in enumerate(trace) if v[0]==target),None)
        self.assertAlmostEqual(float(8*Fraction(15,16)**64),0.12860317080762104,15)
        self.assertAlmostEqual(-1/math.log(15/16),15.49462216322538,9)
        for y0 in range(-32,33):
            fixed=run(z(300),y0,'round')[-1][0]
            self.assertEqual(fixed,min(8,max(-8,y0)))
            self.assertEqual(run(z(300),y0,'trunc')[-1][0],0)
            self.assertEqual(run(z(300),y0,'carry')[-1][0],0)
            wide=run(z(300),y0,'wide')[-1]
            self.assertEqual(wide[0],0);self.assertLessEqual(abs(wide[1]),8)
        for sign in (-1,1):
            self.assertEqual(run(z(16),8*sign,'round'),[(8*sign,8*sign,0)]*16)
            self.assertEqual([r[0] for r in run(z(8),8*sign,'trunc')],[s*sign for s in range(7,-1,-1)])
            self.assertEqual(first(run(z(300),8*sign,'carry'),0),43)
            self.assertEqual(first(run(z(300),32*sign,'carry'),0),64)
            self.assertEqual(first(run(z(1024),8*sign,'wide'),0),44)
            self.assertEqual(run(z(1024),8*sign,'wide')[-1],(0,8*sign,0))
            self.assertEqual(run([sign]*300,0,'round')[-1][0],0)
            self.assertEqual(run([sign]*300,0,'trunc')[-1][0],0)
            self.assertEqual(first(run([sign]*300,0,'carry'),sign),16)
            self.assertEqual([r[2] for r in run([sign]*16,0,'carry')],list(range(sign,16*sign,sign))+[0])
            self.assertEqual(first(run([sign]*1024,0,'wide'),sign),11)
            self.assertEqual(run([sign]*1024,0,'wide')[-1],(sign,249*sign,0))
        self.assertEqual(run(z(100),-8,'floor')[-1][0],-8)
        self.assertEqual(run([100]*300,0,'round')[-1][0],93)
        self.assertEqual(run([100]*300,0,'trunc')[-1][0],85)
        self.assertEqual(first(run([100]*300,0,'carry'),100),81)
        # Bounded sign changes and constant targets with an initially arbitrary
        # legitimate remainder. Check current output and internal residual.
        for x in range(-16,17):
            for y0 in [-32,-8,0,8,32]:
                for r in [-15,-1,0,1,15]:
                    t=run([x]*256,y0,'carry',r)
                    self.assertEqual(t[-1][0],x)
                    self.assertTrue(all(min(x,y0)<=a<=max(x,y0) for a,_,_ in t))
                w=run([x]*256,y0,'wide')[-1]
                self.assertEqual(w[0],x)
                self.assertLessEqual(abs(w[1]-x*256),8)
        for mode in ['round','trunc','wide','carry']:
            run([-32768,32767]*64,0,mode)
        self.assertEqual((-32768+15*-32768,32767+15*32767),(-524288,524272))
        self.assertEqual((-32768+15*-32768)*256,-134217728)
        self.assertEqual((32767+15*32767)*256,134213632)
        # Independently process chunked input using preserved remainder; a
        # deliberately reset remainder on every eight samples loses the step.
        y=r=0; out=[]; seq=[1]*32+[-3]*33+[0]*17+[4]*7
        for i in range(0,len(seq),7):
            trace=run(seq[i:i+7],y,'carry',r);out+=trace;y,r=trace[-1][1:]
        self.assertEqual(out,run(seq,0,'carry'))
        self.assertEqual(run([1]*8,0,'carry')[-1][0],0)
        self.assertEqual(run([1]*16,0,'carry')[-1][0],1)
    def test_97_iir_state_quantization_content_and_source_contract(self):
        c=self.cases[-1]
        self.assertEqual(c['id'],'adi-iir-state-quantization-deadband')
        for token in ['15/16','7.5','0.128603','15.49 ms','第 8 拍','第 43 拍','第 44 拍','第 16 拍','第 11 拍','±0.03125','249/256','65550','−134217728','TRUNC_ZERO','未下载、编译或执行']:
            self.assertIn(token,json.dumps(c,ensure_ascii=False))
        self.assertFalse('？' in c['title'] or '?' in c['title'])
        self.assertEqual(len(c['sources']),4)
        for source in c['sources']:self.renderer.url(source['url'],True)
        for bad in ['https://ez.analog.com/elsewhere','https://ez.analog.com.evil.example/a','https://ez.analog.com@evil.example/x','http://ez.analog.com/x','https://ez.analog.com:443/x']:
            with self.assertRaises(ValueError):self.renderer.url(bad,True)
        self.assertIn('#adi-iir-state-quantization-deadband',self.doc.links)

if __name__=='__main__':unittest.main(verbosity=2)
