# 실험 설계서

[`example_result.json`](example_result.json)의 `lab`에 논리곱 게이트를 실행하는 예시가 있습니다. 실험실은 예측, 입력 조작, 결과 설명, 확인 문제를 순서대로 보여 줍니다.

| 필드 | 용도 |
| --- | --- |
| `title`, `concept`, `formula` | 제목, 한 줄 개념, 화면에 표시할 식 |
| `scene`, `gate` | 장면 종류와 게이트 이름. 예시는 `logic_gate`, `AND`를 사용합니다. |
| `variables` | 입력 목록. 각 입력에 `name`, `label`, `min`, `max`, `step`, `value`와 선택 항목 `unit`을 넣습니다. |
| `outputs` | 출력 목록. 각 출력에 `name`, `label`, `expr`와 선택 항목 `unit`을 넣습니다. |
| `graph` | 선택 항목. `x`는 `name`, `min`, `max`를, `y`의 각 항목은 `expr`과 `label`을 받습니다. |
| `predict`, `challenge` | 질문 객체. 각각 `question`, `choices`, `answer_index`, `why`를 받습니다. 첫 보기의 인덱스는 `0`입니다. |
| `cover` | 결과를 설명하는 글 |

식은 입력 변수와 앞에서 계산한 출력, 숫자, 괄호, 기본 산술·비교·논리 연산자, 삼항 연산자를 사용할 수 있습니다. `abs`, `exp`, `log`, `ln`, `sqrt`, `sin`, `cos`, `tan`, `pow`, `min`, `max`, `PI`, `E`를 지원합니다. 예시의 출력은 `A * B`입니다. 변수와 출력 이름은 영문자 또는 밑줄로 시작하고 영문자, 숫자, 밑줄을 사용합니다.

`kok/lab.html`을 바로 열면 `example_result.json`의 `lab`을 읽습니다. 콕의 답 카드에서 열면 콕이 해당 설계서를 전달합니다. 직접 연동하는 경우 `#lab=` 뒤에 UTF-8 JSON을 base64url로 인코딩한 값이나, 같은 출처의 부모 창에서 `{type: 'lab-spec', spec}` 메시지를 사용할 수 있습니다.
