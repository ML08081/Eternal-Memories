// ============================================================================
//  自定义记忆配置文件（已导入全部 22 段 2026 专属照片与视频记忆 + 文艺背面寄语）
//  提示：每张拍立得均支持点击拿起 → 「翻面」阅览背面寄语，或「写背面」在线改写。
// ============================================================================

window.CHRISTMAS_CONFIG = {
  badge: "CHRISTMAS 2026",
  titleLine1: "Merry",
  titleLine2: "Christmas",
  subtitle: "把今年的照片和视频，挂在光里",
  targetDate: "2026-12-25",
  theme: "blueEmerald",
  showCodeRunner: true,
  showIntroLetter: true,
  letterTo: "致 特别的你",
  letterBody: "愿这个冬天的每一片雪花，\n都轻轻落在你温柔的梦里。\n这一年所有值得珍藏的瞬间，\n我都悄悄挂进了这棵发光的圣诞树里。\n圣诞快乐，愿你平安喜乐，万事胜意。",
  letterFrom: "2026.12.25 · 圣诞快乐",

  // 心愿同步配置：将 cloudflare-worker/wish-worker.js 部署后填入 Worker 网址，
  // 访客许愿时就会自动把心愿保存到本仓库的 wishes/ 文件夹中
  wishSync: {
    endpoint: "https://eternal-memories-wish.3369708193.workers.dev",
    secret: ""
  },

  // 隐藏彩蛋信件配置（当访客看完所有照片及其背面寄语后自动触发）
  // 之后想好信件内容，直接修改下面的 title / to / body / from 即可
  easterEggLetter: {
    enabled: true,
    kicker: "✦  HIDDEN LETTER · 星河彩蛋  ✦",
    envelopeTo: "给看完所有星光的你",
    envelopeHint: "所有照片与背面寄语都已被你读完 · 点击火漆拆开隐藏来信",
    title: "A Secret Letter",
    to: "致 看完所有回忆的你",
    body: "当你翻看完挂在树上的每一张照片，\n也读完了藏在相片背面的每一句话，\n这封偷偷藏在星河深处的隐藏来信，终于向你展开。\n\n（这里的信件正文已为你预留好位置，\n之后想好内容后，打开 memories.js 中的 easterEggLetter 修改即可。）",
    from: "2026.12.25 · 藏在星河尽头的彩蛋",
    buttonText: "✦ 珍藏这封信"
  }
};

window.CHRISTMAS_MEMORIES = [
  {
    "src": "./memories/mem_01.jpg",
    "type": "image",
    "caption": "梦境摩天轮",
    "date": "2026.03.14",
    "backNote": "当座舱缓缓升进暮色里，\n整座城市的灯火都在脚下泛起微澜。\n原来有些旋转不是为了抵达，\n而是把三月的晚风，绕成一场不愿醒的梦。"
  },
  {
    "src": "./memories/mem_02.jpg",
    "type": "image",
    "caption": "落日晚霞",
    "date": "2026.03.14",
    "backNote": "天边烧起一匹柔软的橘粉绸缎，\n连云朵都放慢了告别的速度。\n恰好你在风里回头，\n落日便成了这一天最盛大的注脚。"
  },
  {
    "src": "./memories/mem_03.jpg",
    "type": "image",
    "caption": "卷发大成功",
    "date": "2026.03.21",
    "backNote": "春风刚把枝头吹软，\n连发梢也跟着卷出了轻盈的弧度。\n镜中那一瞬扬起的眉眼，\n比三月所有的晴天都要明媚几分。"
  },
  {
    "src": "./memories/mem_04.jpg",
    "type": "image",
    "caption": "你的青春，万水千山",
    "date": "2026.03.27",
    "backNote": "不必急着给远方写下答案，\n山海自有它的潮汐与花期。\n你只管迎着光大步向前走，\n脚下的万水千山，终将为你折腰成诗。"
  },
  {
    "src": "./memories/mem_05.jpg",
    "type": "image",
    "caption": "美甲好看，落日温柔",
    "date": "2026.04.19",
    "backNote": "指尖沾了一点微光，\n恰好接住四月黄昏垂落的琥珀色。\n世间美好原是如此轻盈——\n举手投足之间，落日都为你放低了眉眼。"
  },
  {
    "src": "./memories/mem_06.mp4",
    "type": "video",
    "caption": "你知道天空有多蓝",
    "date": "2026.04.24",
    "backNote": "四月的风把云絮揉得极薄，\n抬头便跌进一整片清透的群青。\n若问那天天空究竟有多蓝，\n大约就是按下快门时，心底无声泛起的晴朗。"
  },
  {
    "src": "./memories/mem_07.jpg",
    "type": "image",
    "caption": "故事的主角，是你自己",
    "date": "2026.05.07",
    "backNote": "不必借谁的星光来照亮章节，\n也不必迎合旁人写好的伏笔。\n聚光灯始终落在你走过的每一步，\n这一卷青春里，你本就是唯一的主角。"
  },
  {
    "src": "./memories/mem_08.jpg",
    "type": "image",
    "caption": "老娘独美",
    "date": "2026.05.07",
    "backNote": "自带清风，也自带锋芒，\n不必等谁递来玫瑰，自己便开成盛夏。\n世界喧嚣就由它去吧，\n你只要热烈、舒展、理直气壮地惊艳时光。"
  },
  {
    "src": "./memories/mem_09.jpg",
    "type": "image",
    "caption": "光透过发丝",
    "date": "2026.05.10",
    "backNote": "斜阳穿过发梢的那一秒，\n细碎的金色便在肩头悄悄停泊。\n时间仿佛在这帧画面里屏住呼吸，\n只为替你留住这一缕会发光的温柔。"
  },
  {
    "src": "./memories/mem_10.jpg",
    "type": "image",
    "caption": "细嗅蔷薇",
    "date": "2026.05.10",
    "backNote": "心有山海奔涌，亦不忘低眉听花。\n在五月最饱满的芳菲里稍作停驻，\n一缕蔷薇暗香沾上衣襟，\n原是生活悄悄递来的浪漫回信。"
  },
  {
    "src": "./memories/mem_11.jpg",
    "type": "image",
    "caption": "7月14日",
    "date": "2026.07.14",
    "backNote": "盛夏正走到最滚烫的中章，\n蝉鸣、汽水与长长的白昼都在发光。\n把七月十四日折成一枚书签，\n夹进记忆里，翻开时依旧带着夏夜微甜的风。"
  },
  {
    "src": "./memories/mem_12.jpg",
    "type": "image",
    "caption": "九月花团晶簇",
    "date": "2026.09",
    "backNote": "初秋还未收起夏末的丰盈，\n繁花簇拥着开成一捧晶莹的星群。\n九月把最清澈的露水与色彩，\n都细细攒在了这一眼惊艳的盛放里。"
  },
  {
    "src": "./memories/mem_13.jpg",
    "type": "image",
    "caption": "岁月静好",
    "date": "2026.09.30",
    "backNote": "不必惊天动地，也不必繁花喧闹，\n光影在案前慢慢挪移，风从窗外轻声经过。\n所谓岁月静好，\n不过是此刻心里有光，眼前有安稳的温柔。"
  },
  {
    "src": "./memories/mem_14.jpg",
    "type": "image",
    "caption": "绿荫",
    "date": "2026.10.11",
    "backNote": "十月的日光穿过层叠叶隙，\n在地面织出一片晃动的翡翠碎影。\n站进这片沉静的绿荫里深呼吸，\n连匆忙的季节也愿为你慢下半拍。"
  },
  {
    "src": "./memories/mem_15.jpg",
    "type": "image",
    "caption": "落日晚风",
    "date": "2026.11.20",
    "backNote": "十一月的黄昏来得格外从容，\n晚风掠过耳畔，带着微凉的松木气。\n看着夕阳一点点沉进天际线，\n忽然觉得，所有奔波都被温柔地接住了。"
  },
  {
    "src": "./memories/mem_16.jpg",
    "type": "image",
    "caption": "秋日",
    "date": "2026.11.24",
    "backNote": "银杏与枫叶写完最后一行信笺，\n深秋把整座人间调成了复古的暖棕。\n愿你藏好这一季清朗的阳光，\n带着满怀暖意，步入即将降雪的冬天。"
  },
  {
    "src": "./memories/mem_17.jpg",
    "type": "image",
    "caption": "光过廊桥",
    "date": "2026",
    "backNote": "光影顺着廊柱斜斜铺过青石，\n一头连着微风拂过的旧时光，\n一头通往星辰未至的新风景。\n走过这座桥时，连脚步都变得像诗行一样轻。"
  },
  {
    "src": "./memories/mem_18.jpg",
    "type": "image",
    "caption": "校园一角",
    "date": "2026",
    "backNote": "白墙、树影与下课铃后的微风，\n藏着人生中最清澈的一段留白。\n多年以后再回头望向这一角，\n那年阳光斜落的角度，依然明亮如初。"
  },
  {
    "src": "./memories/mem_19.jpg",
    "type": "image",
    "caption": "桂花开，桂花落",
    "date": "2026",
    "backNote": "风起时满城浮着细碎的甜香，\n风歇时金黄的花雨铺满青砖。\n桂花开得静默，落得也从容，\n像极了那些无需言说、却久久留香的心动。"
  },
  {
    "src": "./memories/mem_20.jpg",
    "type": "image",
    "caption": "海绵宝宝",
    "date": "2026",
    "backNote": "愿你永远保有比奇堡般的赤诚与天真，\n即便世界偶尔下雨，心里也住着一片晴海。\n不管长到多少岁，\n都要像它一样，每天都大笑着奔向喜欢的一切。"
  },
  {
    "src": "./memories/mem_21.jpg",
    "type": "image",
    "caption": "爬山虎的脚",
    "date": "2026",
    "backNote": "沿着砖墙一寸寸向光攀援，\n把寂静的墙面织成流动的绿浪。\n原来所有不动声色的向上生长，\n都在替岁月写下最倔强也最生动的注脚。"
  },
  {
    "src": "./memories/mem_22.jpg",
    "type": "image",
    "caption": "空巷",
    "date": "2026",
    "backNote": "喧嚣退到巷口之外，\n只剩斜阳拉长了光阴的剪影。\n穿过这条安静的空巷时，\n风在身后轻声说：不必慌张，慢一点也很好。"
  }
];
