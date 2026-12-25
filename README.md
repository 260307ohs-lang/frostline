# 프로스트라인 (FROSTLINE)

블록 캐릭터로 싸우는 겨울 배경 1인칭 슈팅 게임입니다. `FROSTLINE.html`을 더블클릭하면 바로 실행됩니다.
설치, 로그인, 서버, 인터넷 연결이 모두 필요 없습니다. Chrome 또는 Edge를 권장합니다.

## 조작

| 키 | 동작 | 키 | 동작 |
| --- | --- | --- | --- |
| W A S D | 이동 | 마우스 왼쪽 / 오른쪽 | 사격 / 조준 |
| Shift | 질주, 조준 중에는 숨 참기 | R | 재장전 |
| Space | 점프, 창문과 상자 넘기 | G | 투척 무기 |
| C | 앉기, 질주 중에는 슬라이딩 | F | 근접 공격 |
| X | 엎드리기 | V | 발사 모드 전환 |
| Q / E | 기울이기 | T | 적 표시 |
| 1 / 2 / 휠 | 무기 교체 | M / Tab | 큰 지도 / 점수판 |

키와 감도는 설정에서 바꿀 수 있습니다. 진행 기록은 브라우저에만 저장됩니다.

## 자동 시험

게임 안에서: 설정 > 저장 > **시험 모드로 열기**. 고정된 시드와 시험 계정(TEST_USER)으로 게임이 다시 열리고,
자동 조종이 스스로 출격해 맵을 돌아가며 플레이합니다. F9로 자동 조종을 켜고 끕니다. 내 기록은 바뀌지 않습니다.

주소 뒤에 붙이는 값: `?test=1`(시험 계정) `&seed=1234` `&auto=1`(자동 조종) `&play=1`(바로 시작)
`&map=station|village|railyard` `&mode=tdm|dom|koth|kc|gg` `&diff=easy|normal|hard|elite` `&n=8`(팀 인원) `&god=1`(무적)

## 코드를 고칠 때

Node 22 이상이 필요합니다. 글자를 새로 추가하면 글꼴을 줄이는 데 Python의 fonttools와 brotli도 필요합니다.

```
npm install
npm run build      # src 를 FROSTLINE.html 한 파일로 묶기
npm test           # 전체 점검 (npm test -- input 처럼 일부만도 가능)
npm run sim -- village kc 7 240   # 화면 없이 경기 한 판: 맵, 모드, 시드, 초
```

- `src/core` 난수, 입력, 저장 / `src/engine` 물리, 렌더러, 재질, 효과, 소리
- `src/world` 맵 제작 도구, 길찾기, 맵 3종 / `src/game` 무기, 병사, 봇, 모드, 자동 조종 / `src/ui` 메뉴와 HUD

## 사용한 오픈소스

three.js(MIT), Pretendard, Barlow Condensed, Black Han Sans(이상 SIL Open Font License 1.1).
라이선스 전문은 `licenses` 폴더에 있습니다.
