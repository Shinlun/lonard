import type { Texts } from './fr'

export const ko: Texts = {
  meta: {
    title: 'Lonard, 우리 가족만의 비공개 소셜 네트워크',
    description: '소식, 캘린더, 프로필, 가계도, 어시스턴트를 초대받은 가족만 들어올 수 있는 비공개 공간에 모았습니다.',
  },
  links: {
    newTab: '(새 탭에서 열림)',
  },
  screenshots: {
    enlarge: '이미지 크게 보기',
    enlarged: '확대한 이미지',
    close: '닫기',
  },
  header: {
    home: 'Lonard 홈',
    languages: '언어',
    contact: '문의',
    sections: '페이지 섹션',
    features: '기능',
    installation: '설치',
  },
  hero: {
    title: '우리 가족만의 비공개 소셜 네트워크',
    description: '소식, 캘린더, 프로필, 가계도, 어시스턴트를 초대받은 가족만 들어올 수 있는 공간에 모았습니다.',
    seeFeatures: '기능 살펴보기',
    image: '다가오는 생일, 멤버, 소식이 보이는 Lonard 홈 화면',
  },
  features: {
    timeline: {
      title: '타임라인',
      description: '가족이 서로 소식을 전하는 공간입니다.',
      points: [
        '사진, 동영상, 음악을 게시물이나 앨범으로 공유',
        '댓글, 반응, 멘션',
        '추억을 다시 찾아 주는 고급 검색',
      ],
      image: '가족들의 여러 게시물이 보이는 타임라인',
      phoneImage: '휴대폰에서 본 게시물, 사진과 가족들의 반응, 댓글',
    },
    calendar: {
      title: '캘린더',
      description: '생일과 기념일, 가족 모임을 한곳에서 확인하세요.',
      points: [
        '프로필에서 자동으로 추가되는 생일',
        '비공개 또는 가족 전체 공개 이벤트',
        '반복 이벤트',
      ],
      image: '가족의 생일과 이벤트가 표시된 이번 달 캘린더',
    },
    member: {
      title: '멤버',
      description: '조상부터 막내까지, 가족 모두의 자리가 있습니다.',
      points: [
        '프로필: 사진, 주요 날짜, 연락처',
        '멤버 사이의 가족 관계',
        '관리 계정: 어린아이처럼 계정이 없는 사람의 프로필은 가족이 대신 관리',
      ],
      image: '기본 정보, 연락처, 가족이 보이는 멤버 프로필',
    },
    genealogy: {
      title: '가족사',
      description: '가족 관계를 바탕으로 가계도가 저절로 그려집니다.',
      points: [
        '여러 세대를 하나의 가계도에',
        '부모, 자녀, 배우자와 파트너',
        '가계 하나하나를 자유롭게 살펴보기',
      ],
      image: '여러 세대에 걸친 가족의 가계도',
    },
    assistant: {
      title: 'Lonard에게 물어보세요',
      description: '가족에 대해 질문하거나 변경을 요청하세요. 어시스턴트가 알아서 처리하며, 동의 없이는 아무것도 바뀌지 않습니다.',
      points: [
        '멤버, 가족 관계, 이벤트에 관한 질문에 답변',
        '추가하거나 수정할 내용을 준비하고, 승인은 직접',
        '내가 볼 수 있는 정보만 확인',
      ],
      image: '질문에 답한 뒤 멤버 추가를 제안하고 확인을 기다리는 어시스턴트와의 대화',
      note: '선택 사항입니다. 어시스턴트는 Anthropic의 AI를 사용해 요청을 처리합니다.',
    },
    notifications: {
      title: '알림과 이메일',
      description: '매일 Lonard를 열지 않아도 가족 소식을 놓치지 않습니다. 받을 알림은 각자 선택합니다.',
      points: [
        '댓글, 반응, 멘션, 초대 알림',
        '이벤트 전날 알림',
        '이메일로 받는 한 주 요약',
      ],
      image: '댓글, 반응, 멘션, 초대가 표시된 알림 목록',
    },
    settings: {
      title: '나에게 맞게',
      description: '저마다 취향에 맞게 Lonard를 설정할 수 있습니다.',
      points: [
        '밝은 테마 또는 어두운 테마, 다섯 가지 색상',
        '다섯 가지 언어 지원',
        '컴퓨터에서도 휴대폰에서도',
      ],
      image: '테마 색상, 언어, 이메일을 설정하는 화면',
      phoneImage: '휴대폰에서 본 같은 설정 화면',
    },
  },
  privacy: {
    title: '비공개가 기본',
    description: '우리 가족에게만 열려 있는 공간입니다.',
    points: [
      '초대를 받아야만 들어올 수 있음',
      '프로필도 게시물도 외부에 공개되지 않음',
      '광고 없음, 추적 없음',
    ],
  },
  installation: {
    title: '우리 가족을 위한 Lonard',
    description: '가족마다 고유한 공간과 데이터가 있습니다. 누가 관리할지 선택하세요.',
    selfHosted: {
      title: '직접 설치하기',
      price: '무료',
      description: '서버와 도메인이 있다면, 가이드를 따라 첫 계정까지 만들 수 있습니다.',
      points: [
        'Docker로 설치',
        '데이터는 내 서버에 그대로 보관',
        '소스 코드 공개, 비상업적 용도는 무료',
      ],
      link: '설치 가이드 (영어)',
    },
    hosted: {
      title: '호스팅을 맡기기',
      price: '유료',
      description: '서버를 직접 관리하고 싶지 않으신가요? 편하게 문의해 주세요.',
      points: [
        '우리 가족만을 위한 공간',
        '설치와 업데이트 포함',
        '백업 포함',
      ],
      link: '문의하기',
    },
  },
  footer: {
    question: 'Lonard에서 온 가족이 함께할 준비가 되셨나요?',
    install: 'Lonard 설치하기',
    seeCode: '코드 보기',
  },
}
