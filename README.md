# OIR Data Viewer — Web Edition (ICRP 134 · 137 · 141)

ICRP OIR 전자부록의 Windows 프로그램 **OIR Data Viewer v4.01.04.19**를 GitHub Pages에서 동작하는 정적 웹앱으로 옮긴 것입니다.
원본과 같은 `.ird` 데이터 파일을 그대로 읽어(바이너리 형식을 역공학해서 재구현) 계산하므로 표시되는 값은 원본 프로그램과 같습니다.

- 비밀번호: **`redpass`** (변경 방법은 아래 참조)
- 외부 라이브러리나 CDN이 필요 없음(HTML/CSS/JS만 사용). 오프라인 사용과 홈 화면 설치(PWA)를 지원합니다.

## 1. GitHub Pages 배포

1. 새 저장소를 만들고(비공개 권장, 아래 보안 설명 참조) 이 폴더의 내용을 **그대로** 저장소 루트에 올립니다.
   ```
   index.html  manifest.webmanifest  sw.js  .nojekyll  LICENSE_OIR_DViewer.TXT
   assets/     data/     tools/     README.md
   ```
2. 저장소 **Settings → Pages → Build and deployment**: Source = *Deploy from a branch*, Branch = `main` / `(root)`.
3. 1–2분 뒤 `https://<계정>.github.io/<저장소>/` 에서 열립니다.

> Web Crypto는 보안 컨텍스트에서만 동작합니다. 로컬에서 시험하려면 파일을 더블클릭하지 말고
> `python -m http.server 8000` 실행 후 `http://localhost:8000` 으로 여세요.

## 2. 사용자 확인(비밀번호) 방식

- 데이터(.ird 16개, 도움말, 매니페스트)는 **AES-256-GCM으로 암호화**되어 `data/*.bin`에 저장됩니다.
  키는 비밀번호에서 PBKDF2-SHA256(250,000회)로 유도합니다. 저장소에는 평문 데이터가 없고 파일명도 무작위입니다.
- 비밀번호가 틀리면 복호화 자체가 실패하므로 JavaScript를 수정해 우회할 수 없습니다.
- “이 기기에서 로그인 유지”를 켜면 유도된 키를 브라우저(localStorage)에 보관합니다. 끄면 탭을 닫을 때까지만 유지됩니다. 상단 자물쇠 버튼으로 즉시 잠급니다.
- 한계: 정적 사이트이므로 서버 측 계정 관리·접속 기록은 없고, 비밀번호를 아는 사람은 누구나 열 수 있습니다. `redpass`처럼 짧은 비밀번호는 암호문을 내려받은 사람이 오프라인 대입 공격을 시도할 수 있으므로, 민감도에 따라 더 긴 비밀번호나 **비공개 저장소 + Pages 접근 제한**(GitHub Enterprise) 사용을 권합니다.
- 라이선스: ICRP 전자부록은 `LICENSE_OIR_DViewer.TXT` 조건(정당하게 출판물을 보유한 사람의 사용, 사본·수정본에 라이선스 파일 포함)에 따릅니다. 공개 배포 전에 조건을 확인하십시오.

## 3. 데이터 다시 빌드 / 비밀번호 변경 / 핵종 추가

전체 IRData 폴더(예: OIR Part 2·3·4 전체 핵종)나 `RadonData.txt`를 추가할 때, 또는 비밀번호를 바꿀 때:

```bash
pip install -r tools/requirements.txt          # cryptography, beautifulsoup4
python tools/build_data.py --ird-dir "C:/.../IRData" \
       --chm "C:/.../OIRDataViewerHelp.chm" \      # 선택: 원본 도움말 포함(7-Zip 필요)
       --password "새비밀번호"
git add data && git commit -m "rebuild data" && git push
```

- 모든 `.ird`는 빌드 시 전체 구조를 검증합니다(구조가 다르면 건너뛰고 알림).
- `RadonData.txt`가 IRData 폴더에 있으면 자동 포함됩니다. 이번에 받은 IRData에는 이 파일이 없어서, 라돈 화면은 파일을 불러오도록 안내합니다(이 기기에서만 사용).
- 원본 IRData, `.ird`, `.chm`, `.exe`는 저장소에 올리지 마세요(`.gitignore`에 포함).

## 4. 원본 기능 대응표

| 원본 (Windows) | 웹 |
|---|---|
| Dose per Intake › Radionuclides: 다핵종 표, 원소/핵종/경로/물질/AMAD 셀 편집, 섭취량·선량·% , 행 이동(맨위/위/아래/맨아래), 추가/삭제/전체삭제, 단위(Sv·mSv·µSv / Bq·kBq·MBq·nCi·µCi·mCi·Ci), 클립보드 복사 | 동일 + 총선량 요약, 일괄 설정, CSV, 목록 저장/불러오기(JSON), 모바일 카드 보기 |
| Add Radionuclides 대화상자: 원소별 트리/다열 목록, 정렬(ABC/주기율표/질량수), `<` `<<`, 순서 이동 | 검색 가능한 대화상자(원소 그룹, 원소 단위 일괄 추가, 모두 추가, 선택 순서 이동) |
| Materials: 경구/흡입 물질 체크리스트(모두 선택/해제), 주입, AMTD/AMAD 11단계(모두 선택/해제), e(50) 표, 장기별 hT(50) 표시, 단위, 복사 | 동일 + 남/여/평균 선택, 행/열 전환, e(50) 정렬·막대, CSV |
| 핵종 선택 패널의 실행 취소/다시 실행 | 이전/다음 핵종 버튼 |
| Dose per Content & Reference Bioassay Functions: 섭취 조건, z(t) / 지정 선량의 함량(0.01–100 mSv) / m(t), 장기·배설물 열(Whole Body, Urine, Faeces, AT*, Lungs*, Skeleton*, Liver*, Thyroid*), 자손 핵종 표기(Cs-137→Ba-137m), 단위(선량·함량·섭취·시간 일/시/년), 소수일 제외, 복사 | 동일 + 측정 핵종 선택, 열 표시 선택, 시간 이동, CSV, **측정값 해석 계산기**(섭취량·E(50) 추정) |
| 그래프: 드래그 확대, 우클릭 이동, 자동 축척, X/Y 로그·선형, 가로/세로 주·보조 격자, 범례(체크박스)·그래프 위 범례, 선 표시, 점 좌표 표시, 파일 저장, 클립보드 복사 | 동일(마우스·터치·키보드) + PNG/SVG 저장, 이미지 복사, 전체 화면, 표↔그래프 연동 강조 |
| Radon: 가스 선량계수 및 라돈·토론 자손 5개 상황, 장기별 등가선량 표시, 복사 | 동일(RadonData.txt 형식은 원본 코드에서 확인) + mSv/WLM, Sv per Bq·h·m⁻³ 환산 열, CSV |
| Help(F1): About, Key Terms, IDC Task Group, Copyright notice, 화면별 도움말 | 도움말 창(원본 도움말 + 웹 사용 안내, 문맥 도움말 버튼) |
| Options: 단위 기본값, 자동 저장 | 설정(언어 한/영, 테마, 글자 크기, 유효숫자 2–4, 숫자 표기) + 모든 화면 상태 자동 저장, URL 공유 |

## 5. 구조

```
index.html                 로그인/앱 셸
assets/oir-core.js         .ird 파서, 시간 격자(275점), 장기·영역 정의, 단위, 암호 처리
assets/oir-chart.js        의존성 없는 캔버스 차트(로그축, 확대/이동, 핀치, PNG/SVG)
assets/oir-app.js          화면(핵종별, 물질별, 생체분석, 라돈), 대화상자, 도움말, 설정
assets/oir-i18n.js         한국어/영어 문자열
assets/oir.css             반응형·다크 모드 스타일
data/meta.json             PBKDF2 솔트·반복수(공개 정보)
data/*.bin                 암호화된 매니페스트와 핵종 데이터
tools/build_data.py        데이터 빌드 스크립트
tools/halflives_icrp107.json  ICRP-107 반감기 표(원본 실행파일 INDEX 자원에서 추출)
sw.js, manifest.webmanifest   오프라인/설치 지원
```

검증: 16개 `.ird`를 Python과 JavaScript 파서로 각각 읽어 모든 e(50)·생체분석 배열 길이가 일치함을 확인했고, 30개 장기 hT에 ICRP 103 조직가중치를 적용한 값이 파일의 e(50)과 일치합니다. Co-60 섭취 z(t)는 원본 도움말 스크린샷 값(3.2E-9, 9.4E-8, 6.1E-6 …)과 같습니다.
