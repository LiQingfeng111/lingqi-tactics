// 草莓熊的邮件：单机分发礼包与无限补给
export const STRAWBERRY_AVATAR = './assets/repo/strawberry_bear.png';

export function mailBadge(s) {
  return MAILS.filter(m => !s?.mails?.read?.[m.id] || !s?.mails?.claimed?.[m.id]).length;
}

export const MAILS = [
  {
    id: 'strawberry_infinite',
    from: '草莓熊',
    title: '给收藏家的无限补给包',
    date: '岁华初启',
    avatar: STRAWBERRY_AVATAR,
    body: '嗨！我是草莓熊，把这份「无限补给」塞进你的信箱啦～\n'
      + '领取后，冬谷币、灰珀、彩珀、请调券、教材、考核证、制造书、岁华笺以及活力都不会再被扣减，'
      + '抽卡、强化、突破、扫荡都能随便造！\n'
      + '想重新体验真实手游节奏时，随时在邮件页把无限补给关掉就好。祝你玩得开心！',
    infinite: true,
    reward: {
      coin: 999999, jade: 999999, gem: 999, ticket: 999, exp: 9999, assess: 9999,
      badge: 999, affinityGift: 999, craftBook: 999, eventCoin: 99999, medal: 999,
      宿卫: 999, 轻锐: 999, 远击: 999, 构术: 999, 战略: 999,
    },
  },
  {
    id: 'strawberry_welcome',
    from: '草莓熊',
    title: '初来乍到 · 草莓熊的见面礼',
    date: '岁华初启',
    avatar: STRAWBERRY_AVATAR,
    body: '欢迎来到灵契·物华新章！这里藏着 48 位器者、五章主线、演训、试炼、派遣和岁华迭影活动。\n'
      + '小提示：设置页连点版本号 5 次可以打开隐藏开发者面板，快速解锁全部内容验收～\n'
      + '这封见面礼送几张请调券和彩珀，先去招集几位伙伴吧！',
    reward: { ticket: 30, gem: 10, jade: 3000 },
  },
];
