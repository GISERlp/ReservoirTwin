# 黄河上游系统参照与独立核验

两张用户截图提供界面层次和空间视觉的参照。第一张把单库场景放在画面中央，两侧分别显示监测、工程资料和运行场景，底部提供切换。第二张强调流域外形、水系和站点层次。画面里的水库名称、监测读数、菜单及水印属于参考素材。

实际产品方面，美国垦务局 RISE 支持从地图确认站点、查找关联资料、按时间与参数查询序列。其公开库情图并列显示当日库容、总库容、数据日期和来源。适合借鉴的做法是在选库后同步数据面板，给数据标注来源、口径和时间。黄河上游界面应单独标注工程档案、气象模型和模拟控制的状态。［[RISE 公共门户](https://data.usbr.gov/)］［[库情资料与地图](https://data.usbr.gov/visualizations/reservoir-conditions/)］

国家数据局公开的甘肃智慧水利一张图案例采用统一地图底板，查询河流、流域、测站与水利工程的关联。适合借鉴的做法是从流域二维选中水库，再主动进入单库三维。通过浏览器返回时，二维应恢复水库选择，保持用户的位置上下文。［[甘肃智慧水利案例](https://www.nda.gov.cn/sjj/swdt/dfdt/0127/ff808081-9b5e8626-019b-fec3e152-047b.pdf#page=193)］

公开模型候选有美国陆军工兵团 Sacramento District 的通用重力坝（CC Attribution），以及 Innerscene 通用混凝土溢流坝（CC0）。本轮以两者作形态参照，场景采用独立 Three.js 模型，闸门和泄水状态由应用自身控制。［[USACE 通用坝](https://sketchfab.com/3d-models/gravity-dam-d761a8b4ee184839912d41aefe6f096d)］［[Innerscene 通用坝](https://www.innerscene.com/tools/library/3d-parts/concrete-gravity-dam-30-m-with-ogee-spillway-fe109903)］

核验范围包括默认二维全流域、边界与河网图层、选点与详情联动、三维跳转及返回、闸门和泄水画面联动、数据出处与天气失败状态、地图和单库画面在常见分辨率下的可读性。
