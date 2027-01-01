/** @type {import('tailwindcss').Config} */
// 색상 값은 src/styles/index.css 의 CSS 변수에 있다. 여기서는 이름만 연결한다.
const v = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        sage: v('sage'),
        moss: v('moss'),
        wheat: v('wheat'),
        sky: v('sky'),
        sun: v('sun'),
        coral: v('coral'),
        cream: v('cream'),
        oak: v('oak'),
        wood: v('wood'), // 글자·버튼용 진한 나무색
        petal: v('petal'),
        apricot: v('apricot'),
        mist: v('mist'),
        lavender: v('lavender'),
        bark: v('text'),
      },
      // 나무색 글씨는 단추 바탕(bg-wood)보다 한 단계 진하다 (index.css --color-wood-ink)
      textColor: { wood: v('wood-ink') },
      fontFamily: {
        // 본문: 영문 Nunito, 한글 나눔스퀘어라운드 Regular (index.css 에서 불러온다)
        display: ['Nunito', 'NanumSquareRound', 'system-ui', 'sans-serif'],
        // 제목·버튼: 영문 Fraunces. 한글은 한국어 화면에서 나눔스퀘어라운드(제목 800, 버튼 700)로 덮어 쓴다.
        title: ['Fraunces', 'NanumSquareRound', 'Georgia', 'serif'],
      },
      // 굵기를 한 단계 낮춘다 (Nunito·Fraunces 는 가변 글꼴이라 중간 굵기도 그대로 그린다)
      fontWeight: {
        semibold: '540',
        bold: '620',
      },
      keyframes: {
        // 숫자 배지가 톡 나타나는 짧은 효과
        pop: { '0%': { transform: 'scale(0.4)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } },
        // 캐릭터가 살짝 위아래로 숨 쉬듯 움직이기
        bob: { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-4px)' } },
        // 가구가 방에 톡 내려앉기
        settle: { '0%': { transform: 'translateY(-10px) scale(0.94)', opacity: '0' }, '100%': { transform: 'translateY(0) scale(1)', opacity: '1' } },
        // 보상 재료가 아래에서 살며시 나타나기
        rise: { '0%': { transform: 'translateY(8px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        // 찾는 도형이 아닐 때 살짝 좌우로 흔들기 (벌칙이 아니라 '그건 아니야' 신호)
        shake: { '0%, 100%': { transform: 'translateX(0)' }, '25%': { transform: 'translateX(-5px)' }, '75%': { transform: 'translateX(5px)' } },
        // 가구를 놓은 자리에서 둥근 빛이 한 번 퍼지고 사라진다
        ring: { '0%': { transform: 'scale(0.7)', opacity: '0.9' }, '100%': { transform: 'scale(1.35)', opacity: '0' } },
        // 캐릭터가 기쁘거나 놀랄 때 한 번 폴짝
        hop: { '0%, 100%': { transform: 'translateY(0)' }, '40%': { transform: 'translateY(-10px)' } },
        // 마을에서 걸을 때 통통 (움직임 줄이기면 index.css 가 멈춘다)
        walk: { '0%, 100%': { transform: 'translateY(0) rotate(-3deg)' }, '50%': { transform: 'translateY(-4px) rotate(3deg)' } },
        // 사진 찍을 때 잠깐 하얗게 번쩍
        flash: { '0%': { opacity: '0.85' }, '100%': { opacity: '0' } },
        // 다음에 갈 곳 화살표가 그 자리를 콕콕 가리키기 (움직임 줄이기면 멈춘 화살표)
        nudge: { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(7px)' } },
      },
      animation: {
        pop: 'pop 0.25s ease-out both',
        bob: 'bob 2.8s ease-in-out infinite',
        settle: 'settle 0.3s ease-out both',
        rise: 'rise 0.35s ease-out both',
        shake: 'shake 0.4s ease-in-out',
        ring: 'ring 0.6s ease-out both',
        hop: 'hop 0.45s ease-out',
        walk: 'walk 0.36s ease-in-out infinite',
        flash: 'flash 0.5s ease-out both',
        nudge: 'nudge 1.1s ease-in-out infinite',
      },
      // 눌린 단추가 돌아올 때 눌린 모습도 함께 천천히 (index.css '눌린 느낌')
      transitionProperty: {
        transform: 'transform, translate, filter, box-shadow',
        colors: 'color, background-color, border-color, text-decoration-color, fill, stroke, translate, filter, box-shadow',
      },
      boxShadow: {
        // 눌리는 느낌의 입체 버튼 그림자
        // 눌리는 느낌의 입체 버튼: 아래 그림자 + 위쪽 안쪽의 빛 한 줄 (손으로 만질 수 있을 것 같은 느낌)
        pop: '0 5px 0 0 rgb(var(--color-text) / 0.18), inset 0 2px 0 0 rgb(255 255 255 / 0.28)',
        'pop-sm': '0 2px 0 0 rgb(var(--color-text) / 0.18), inset 0 1px 0 0 rgb(255 255 255 / 0.28)',
        soft: '0 10px 30px -12px rgb(var(--color-text) / 0.35)',
      },
    },
  },
  // 눌린 모양은 [data-pressed] 에도 똑같이 (아이폰에서 이어 누를 때: src/app/noLoupe.ts)
  plugins: [({ addVariant }) => addVariant('active', ['&:active', '&[data-pressed]'])],
};
