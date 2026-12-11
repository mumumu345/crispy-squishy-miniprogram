/**
 * 8 款多风格脆皮捏捏预设配置
 * 涵盖甜品、萌物、马卡龙、冰壳、日系、烘焙、暗黑等风格，全部开放自由切换
 */
const SQUISHY_LIST = [
  {
    id: 'strawberry_paw',
    name: '草莓白巧猫爪',
    tag: '甜品萌物',
    desc: '粉嫩肉垫外裹白巧脆衣，点缀草莓冻干粒',
    shape: 'paw',
    soundStyle: 'crisp',
    theme: {
      bgTop: '#FFF2F6',
      bgBottom: '#FFE0EA',
      accent: '#FF6B9A',
      accentDark: '#E0487B',
      textColor: '#5B2C3D',
      subTextColor: '#9C6678',
      darkMode: false
    },
    core: {
      innerColor: '#FF9EBB',
      outerColor: '#FF6F9C',
      padColor: '#FFD0DF',
      glossColor: 'rgba(255, 255, 255, 0.55)'
    },
    shell: {
      baseColor: '#FFF8F0',
      edgeColor: '#F3DFC8',
      crackDark: '#D9A78B',
      crackLight: '#FFFFFF',
      shardColors: ['#FFF8F0', '#F7E5D2', '#FFD6E3', '#FF8FB3'],
      sprinkleType: 'strawberry',
      opacity: 0.96
    }
  },
  {
    id: 'choco_donut',
    name: '黑巧熔岩甜甜圈',
    tag: '浓郁美食',
    desc: '松软可可芯裹满丝滑黑巧脆皮与彩糖针',
    shape: 'donut',
    soundStyle: 'crisp',
    theme: {
      bgTop: '#FDF6EF',
      bgBottom: '#F5E2CE',
      accent: '#8B4A2B',
      accentDark: '#633018',
      textColor: '#4A2B1B',
      subTextColor: '#8B6550',
      darkMode: false
    },
    core: {
      innerColor: '#E8A86B',
      outerColor: '#C97B3E',
      glossColor: 'rgba(255, 240, 215, 0.45)'
    },
    shell: {
      baseColor: '#4B281A',
      edgeColor: '#2E160D',
      crackDark: '#1A0B05',
      crackLight: '#8E5A42',
      shardColors: ['#4B281A', '#3B1E12', '#683926', '#FF85A1', '#FFD166'],
      sprinkleType: 'rainbow',
      opacity: 0.97
    }
  },
  {
    id: 'caramel_pudding',
    name: '焦糖布丁脆壳',
    tag: '法式焦糖',
    desc: 'Q弹奶香布丁表面覆盖一层琥珀焦糖玻璃壳',
    shape: 'pudding',
    soundStyle: 'ice',
    theme: {
      bgTop: '#FFFBF0',
      bgBottom: '#FFECC2',
      accent: '#D97706',
      accentDark: '#B45309',
      textColor: '#5C3A0E',
      subTextColor: '#9A6F37',
      darkMode: false
    },
    core: {
      innerColor: '#FFF1A8',
      outerColor: '#FCD34D',
      glossColor: 'rgba(255, 255, 255, 0.65)'
    },
    shell: {
      baseColor: '#C86414',
      edgeColor: '#8C3B08',
      crackDark: '#5A2203',
      crackLight: '#FFE4A3',
      shardColors: ['#D97706', '#B45309', '#F59E0B', '#FDE68A'],
      sprinkleType: 'caramel',
      opacity: 0.88
    }
  },
  {
    id: 'matcha_mochi',
    name: '宇治抹茶雪媚娘',
    tag: '日系清新',
    desc: '冰凉软糯抹茶白玉芯，外层酥脆抹茶白巧壳',
    shape: 'mochi',
    soundStyle: 'crisp',
    theme: {
      bgTop: '#F3FAF2',
      bgBottom: '#DCF0DA',
      accent: '#4F8A4B',
      accentDark: '#366933',
      textColor: '#254424',
      subTextColor: '#61825F',
      darkMode: false
    },
    core: {
      innerColor: '#F4FBE8',
      outerColor: '#C8E6B5',
      glossColor: 'rgba(255, 255, 255, 0.6)'
    },
    shell: {
      baseColor: '#7CB369',
      edgeColor: '#568B46',
      crackDark: '#335927',
      crackLight: '#D8F3C8',
      shardColors: ['#7CB369', '#649B52', '#A3D18E', '#E8F7DF'],
      sprinkleType: 'matcha',
      opacity: 0.94
    }
  },
  {
    id: 'aurora_ice',
    name: '极光冰壳糯米糍',
    tag: '冰感透亮',
    desc: '半透明冰晶糖壳包裹香芋紫流光果冻内芯',
    shape: 'crystal',
    soundStyle: 'ice',
    theme: {
      bgTop: '#F1F6FF',
      bgBottom: '#DFE8FF',
      accent: '#6C63FF',
      accentDark: '#4F46E5',
      textColor: '#2A275C',
      subTextColor: '#6B689E',
      darkMode: false
    },
    core: {
      innerColor: '#C4B5FD',
      outerColor: '#8B7CF6',
      glossColor: 'rgba(255, 255, 255, 0.72)'
    },
    shell: {
      baseColor: '#D6F0FF',
      edgeColor: '#98D4FA',
      crackDark: '#5EA9DC',
      crackLight: '#FFFFFF',
      shardColors: ['#E6F7FF', '#B3E5FC', '#FFFFFF', '#D8B4FE'],
      sprinkleType: 'ice',
      opacity: 0.78
    }
  },
  {
    id: 'cheese_toast',
    name: '芝士奶盖厚吐司',
    tag: '烘焙治愈',
    desc: '蓬松奶香厚吐司，表面烤出金黄酥脆焦糖芝士皮',
    shape: 'toast',
    soundStyle: 'crisp',
    theme: {
      bgTop: '#FFF8EE',
      bgBottom: '#FCE8CC',
      accent: '#E07A2F',
      accentDark: '#C25E18',
      textColor: '#5A3418',
      subTextColor: '#9A6F4C',
      darkMode: false
    },
    core: {
      innerColor: '#FFF9EB',
      outerColor: '#FDE7B8',
      glossColor: 'rgba(255, 255, 255, 0.55)'
    },
    shell: {
      baseColor: '#F5B553',
      edgeColor: '#D48126',
      crackDark: '#9A5210',
      crackLight: '#FFF0C2',
      shardColors: ['#F5B553', '#E39534', '#FFD685', '#C9721B'],
      sprinkleType: 'butter',
      opacity: 0.94
    }
  },
  {
    id: 'peach_soda',
    name: '蜜桃气泡糖球',
    tag: '马卡龙',
    desc: '水润白桃果冻球裹上珠光蜜桃薄脆糖衣',
    shape: 'peach',
    soundStyle: 'ice',
    theme: {
      bgTop: '#FFF4F0',
      bgBottom: '#FFE0D4',
      accent: '#FF7A6B',
      accentDark: '#E65A4B',
      textColor: '#5E2B25',
      subTextColor: '#A16860',
      darkMode: false
    },
    core: {
      innerColor: '#FFD0C2',
      outerColor: '#FF8C7A',
      glossColor: 'rgba(255, 255, 255, 0.68)'
    },
    shell: {
      baseColor: '#FFAC9B',
      edgeColor: '#F7796A',
      crackDark: '#C94B3E',
      crackLight: '#FFF0EC',
      shardColors: ['#FFBFB2', '#FF9987', '#FFE2DC', '#FFFFFF'],
      sprinkleType: 'pearl',
      opacity: 0.86
    }
  },
  {
    id: 'dark_obsidian',
    name: '暗夜黑金黑曜石',
    tag: '暗黑酷炫',
    desc: '深邃流光暗夜软芯，裹上鎏金纹路黑曜脆壳',
    shape: 'obsidian',
    soundStyle: 'ice',
    theme: {
      bgTop: '#161622',
      bgBottom: '#0C0C14',
      accent: '#F5C451',
      accentDark: '#D49E2A',
      textColor: '#F8F6F0',
      subTextColor: '#9E9BB0',
      darkMode: true
    },
    core: {
      innerColor: '#4C3D7A',
      outerColor: '#231B3D',
      glossColor: 'rgba(245, 196, 81, 0.35)'
    },
    shell: {
      baseColor: '#2A2A3B',
      edgeColor: '#14141F',
      crackDark: '#07070C',
      crackLight: '#F7CE68',
      shardColors: ['#2E2E42', '#1B1B29', '#F5C451', '#FFE699'],
      sprinkleType: 'gold',
      opacity: 0.96
    }
  },
  {
    id: 'bear_cookie',
    name: '焦糖小熊饼干',
    tag: '萌趣烘焙',
    desc: '憨态小熊曲奇软芯，裹上焦糖黄油脆衣与可可豆',
    shape: 'bear',
    soundStyle: 'crisp',
    theme: {
      bgTop: '#FFF7EC',
      bgBottom: '#F7E2C6',
      accent: '#C67B3E',
      accentDark: '#9A5621',
      textColor: '#523018',
      subTextColor: '#8E6444',
      darkMode: false
    },
    core: {
      innerColor: '#F5C891',
      outerColor: '#D69454',
      padColor: '#FFE5C4',
      glossColor: 'rgba(255, 248, 232, 0.52)'
    },
    shell: {
      baseColor: '#E5A35C',
      edgeColor: '#B86E2A',
      crackDark: '#733D0E',
      crackLight: '#FFE6BF',
      shardColors: ['#E5A35C', '#C9803B', '#FFE2B5', '#6B3A1E'],
      sprinkleType: 'strawberry',
      opacity: 0.95
    }
  },
  {
    id: 'ruby_tanghulu',
    name: '晶莹冰糖葫芦',
    tag: '国潮冰脆',
    desc: '酸甜山楂果冻双球，外裹透明琉璃冰糖脆壳',
    shape: 'tanghulu',
    soundStyle: 'ice',
    theme: {
      bgTop: '#FFF2F2',
      bgBottom: '#FFD8D8',
      accent: '#E11D48',
      accentDark: '#BE123C',
      textColor: '#5C1625',
      subTextColor: '#9E4C5E',
      darkMode: false
    },
    core: {
      innerColor: '#FF6B7B',
      outerColor: '#D92642',
      glossColor: 'rgba(255, 255, 255, 0.65)'
    },
    shell: {
      baseColor: '#FFE8EC',
      edgeColor: '#FFA8B8',
      crackDark: '#E11D48',
      crackLight: '#FFFFFF',
      shardColors: ['#FFFFFF', '#FFE4E8', '#FF9EAD', '#F43F5E'],
      sprinkleType: 'ice',
      opacity: 0.72
    }
  },
  {
    id: 'lava_mochi',
    name: '爆浆流心麻薯',
    tag: '人气爆款',
    desc: '软糯拉丝奶香麻薯藏着咸蛋黄流心，外层酥脆白巧',
    shape: 'lava_mochi',
    soundStyle: 'crisp',
    theme: {
      bgTop: '#FFFBF0',
      bgBottom: '#FDECC8',
      accent: '#EA8C1E',
      accentDark: '#C26A0A',
      textColor: '#573610',
      subTextColor: '#967142',
      darkMode: false
    },
    core: {
      innerColor: '#FFF7E0',
      outerColor: '#F3DCAC',
      lavaColor: '#FF9F1C',
      glossColor: 'rgba(255, 255, 255, 0.6)'
    },
    shell: {
      baseColor: '#FFF5E1',
      edgeColor: '#EBD3A7',
      crackDark: '#B88D4C',
      crackLight: '#FFFFFF',
      shardColors: ['#FFF5E1', '#F5DFB5', '#FFB703', '#FFFFFF'],
      sprinkleType: 'gold',
      opacity: 0.94
    }
  }
];

const THICKNESS_MODES = [
  { id: 'thin', label: '薄脆', hp: 1, desc: '一碰就碎，超爽连裂' },
  { id: 'normal', label: '常规', hp: 2, desc: '先裂纹再崩落，层次丰富' },
  { id: 'thick', label: '厚脆', hp: 3, desc: '多重咔嚓，深度解压' }
];

const DIY_SHELL_PRESETS = [
  { id: 'default', name: '原味', preview: 'linear-gradient(135deg,#fff,#ddd)' },
  {
    id: 'white_choco',
    name: '白巧',
    preview: '#FFF8F0',
    shell: {
      baseColor: '#FFF8F0',
      edgeColor: '#F0DBC2',
      crackDark: '#C99B7B',
      crackLight: '#FFFFFF',
      shardColors: ['#FFF8F0', '#F5E2CC', '#FFD6E3'],
      opacity: 0.95
    }
  },
  {
    id: 'dark_choco',
    name: '黑巧',
    preview: '#4B281A',
    shell: {
      baseColor: '#4B281A',
      edgeColor: '#2B140B',
      crackDark: '#160803',
      crackLight: '#8E5A42',
      shardColors: ['#4B281A', '#361B10', '#70402B'],
      opacity: 0.97
    }
  },
  {
    id: 'strawberry',
    name: '草莓',
    preview: '#FF9EBB',
    shell: {
      baseColor: '#FFB3C9',
      edgeColor: '#F06A93',
      crackDark: '#B53860',
      crackLight: '#FFF0F5',
      shardColors: ['#FFB3C9', '#FF85AB', '#FFE0EA'],
      opacity: 0.94
    }
  },
  {
    id: 'matcha',
    name: '抹茶',
    preview: '#7CB369',
    shell: {
      baseColor: '#84BD70',
      edgeColor: '#568B46',
      crackDark: '#335927',
      crackLight: '#DFF5D0',
      shardColors: ['#84BD70', '#649B52', '#C9E8B8'],
      opacity: 0.94
    }
  },
  {
    id: 'ice_glass',
    name: '冰壳',
    preview: '#B8E6FF',
    shell: {
      baseColor: '#D6F0FF',
      edgeColor: '#8CCDF8',
      crackDark: '#4D9AD1',
      crackLight: '#FFFFFF',
      shardColors: ['#E6F7FF', '#B3E5FC', '#FFFFFF'],
      opacity: 0.76
    }
  },
  {
    id: 'obsidian',
    name: '黑金',
    preview: '#2A2A3B',
    shell: {
      baseColor: '#2A2A3B',
      edgeColor: '#14141F',
      crackDark: '#07070C',
      crackLight: '#F7CE68',
      shardColors: ['#2E2E42', '#1B1B29', '#F5C451'],
      opacity: 0.96
    }
  }
];

const DIY_CORE_PRESETS = [
  { id: 'default', name: '原味', preview: 'linear-gradient(135deg,#fff,#ddd)' },
  { id: 'pink', name: '粉桃', preview: '#FF8FB3', core: { innerColor: '#FFABC7', outerColor: '#FF6B9A' } },
  { id: 'taro', name: '香芋', preview: '#B794F4', core: { innerColor: '#D6BCFA', outerColor: '#8B7CF6' } },
  { id: 'pudding', name: '布丁', preview: '#FCD34D', core: { innerColor: '#FFF1A8', outerColor: '#F59E0B' } },
  { id: 'mint', name: '薄荷', preview: '#6EE7B7', core: { innerColor: '#A7F3D0', outerColor: '#34D399' } },
  { id: 'cocoa', name: '可可', preview: '#C97B3E', core: { innerColor: '#E8A86B', outerColor: '#A65B26' } }
];

const DIY_SPRINKLE_PRESETS = [
  { id: 'default', name: '默认' },
  { id: 'none', name: '无撒料' },
  { id: 'rainbow', name: '彩糖针' },
  { id: 'strawberry', name: '果粒碎' },
  { id: 'gold', name: '金箔星芒' },
  { id: 'ice', name: '冰晶闪片' }
];

const WORRY_QUICK_TAGS = ['加班好累', 'DDL焦虑', '不想早起', '水逆退散', '方案又改了', '失眠多梦'];

const BAG_LIQUID_PRESETS = [
  { id: 'glacier_blue', name: '冰川蓝', color: '#60C5F1' },
  { id: 'strawberry_pink', name: '草莓粉', color: '#FF8FB3' },
  { id: 'peach_amber', name: '蜜桃橘', color: '#FFA477' },
  { id: 'taro_purple', name: '香芋紫', color: '#B794F4' },
  { id: 'matcha_green', name: '抹茶绿', color: '#7ED99A' },
  { id: 'crystal_clear', name: '清透露', color: '#D8F3FF' }
];

const BAG_SAND_PRESETS = [
  { id: 'glacier', name: '冰蓝沙', color: '#58B9EB' },
  { id: 'sakura', name: '樱花粉', color: '#FF7EA8' },
  { id: 'gold', name: '鎏金沙', color: '#F5C451' },
  { id: 'lavender', name: '紫晶沙', color: '#A78BFA' },
  { id: 'mint', name: '薄荷沙', color: '#34D399' },
  { id: 'pearl', name: '珍珠白', color: '#FFFFFF' }
];

function applyDiyToSquishy(baseSquishy, diy = {}) {
  if (!baseSquishy) return baseSquishy;
  const shellPreset = DIY_SHELL_PRESETS.find((p) => p.id === diy.shellId);
  const corePreset = DIY_CORE_PRESETS.find((p) => p.id === diy.coreId);
  const sprinkleId = diy.sprinkleId && diy.sprinkleId !== 'default' ? diy.sprinkleId : baseSquishy.shell.sprinkleType;

  return {
    ...baseSquishy,
    core: {
      ...baseSquishy.core,
      ...(corePreset && corePreset.core ? corePreset.core : {})
    },
    shell: {
      ...baseSquishy.shell,
      ...(shellPreset && shellPreset.shell ? shellPreset.shell : {}),
      sprinkleType: sprinkleId
    }
  };
}

module.exports = {
  SQUISHY_LIST,
  THICKNESS_MODES,
  DIY_SHELL_PRESETS,
  DIY_CORE_PRESETS,
  DIY_SPRINKLE_PRESETS,
  WORRY_QUICK_TAGS,
  BAG_LIQUID_PRESETS,
  BAG_SAND_PRESETS,
  applyDiyToSquishy
};
