let currentExam = null;
let currentQuestionIndex = 0;
let answers = [];
let timerInterval = null;
let timeRemaining = 0;

document.addEventListener('DOMContentLoaded', async () => {
  const examId = getExamIdFromUrl();
  if (!examId) {
    window.location.href = '/dashboard';
    return;
  }

  const user = await checkAuth();
  if (!user) return;

  await loadExam(examId, user);
});

function getExamIdFromUrl() {
  const path = window.location.pathname;
  const match = path.match(/\/exam\/([^\/]+)/);
  return match ? match[1] : null;
}

async function loadExam(examId, user) {
  try {
    const exam = await apiRequest(`/exam/${examId}`);
    currentExam = exam;

    const existingAttempt = exam.attempts.find(a => 
      a.student.toString() === user.id && a.status === 'in-progress'
    );

    if (existingAttempt) {
      answers = existingAttempt.answers;
      startExam();
    } else {
      showExamStart();
    }
  } catch (error) {
    console.error('Failed to load exam:', error);
    showNotification('Failed to load exam', 'error');
  }
}

function showExamStart() {
  const container = document.getElementById('exam-container');
  container.innerHTML = `
    <div class="exam-header">
      <h1 class="exam-title">${currentExam.title}</h1>
      <p>${currentExam.description}</p>
      <div class="exam-info">
        <div class="exam-info-item">
          <i class="fas fa-clock"></i>
          <span>Duration: ${currentExam.duration} minutes</span>
        </div>
        <div class="exam-info-item">
          <i class="fas fa-question-circle"></i>
          <span>Questions: ${currentExam.questions.length}</span>
        </div>
      </div>
    </div>
    <div class="card" style="text-align: center; padding: 3rem;">
      <h2>Ready to Start?</h2>
      <p style="margin: 1rem 0; color: var(--gray);">Once you start, the timer will begin. Make sure you have a stable internet connection.</p>
      <button class="btn-submit" onclick="beginExam()">Start Exam</button>
    </div>
  `;
}

async function beginExam() {
  const user = getUser();
  try {
    const response = await apiRequest(`/exam/${currentExam._id}/start`, {
      method: 'POST',
      body: JSON.stringify({ studentId: user.id })
    });

    currentExam = response.exam;
    answers = [];
    startExam();
  } catch (error) {
    showNotification(error.message, 'error');
  }
}

function startExam() {
  timeRemaining = currentExam.duration * 60;
  startTimer();
  renderExam();
}

function startTimer() {
  const timerElement = document.getElementById('timer-value');
  
  timerInterval = setInterval(() => {
    timeRemaining--;
    
    if (timerElement) {
      const minutes = Math.floor(timeRemaining / 60);
      const seconds = timeRemaining % 60;
      timerElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    if (timeRemaining <= 0) {
      clearInterval(timerInterval);
      submitExam();
    }
  }, 1000);
}

function renderExam() {
  const container = document.getElementById('exam-container');
  container.innerHTML = `
    <div class="exam-header">
      <h1 class="exam-title">${currentExam.title}</h1>
    </div>

    <div class="exam-timer">
      <div class="timer-label">Time Remaining</div>
      <div class="timer-value" id="timer-value">--:--</div>
    </div>

    <div class="exam-navigation">
      <div class="question-nav" id="question-nav"></div>
    </div>

    <div id="question-container"></div>

    <div class="exam-actions">
      <button class="btn-exam btn-prev" onclick="previousQuestion()" id="btn-prev">
        <i class="fas fa-arrow-left"></i> Previous
      </button>
      <button class="btn-exam btn-submit-exam" onclick="confirmSubmit()" style="display: none;" id="btn-submit">
        <i class="fas fa-check"></i> Submit Exam
      </button>
      <button class="btn-exam btn-next" onclick="nextQuestion()" id="btn-next">
        Next <i class="fas fa-arrow-right"></i>
      </button>
    </div>
  `;

  renderQuestionNavigation();
  renderQuestion();
}

function renderQuestionNavigation() {
  const nav = document.getElementById('question-nav');
  nav.innerHTML = currentExam.questions.map((q, index) => `
    <button class="question-nav-btn ${index === currentQuestionIndex ? 'active' : ''} ${answers.find(a => a.questionIndex === index) ? 'answered' : ''}" 
            onclick="goToQuestion(${index})">
      ${index + 1}
    </button>
  `).join('');
}

function renderQuestion() {
  const question = currentExam.questions[currentQuestionIndex];
  const container = document.getElementById('question-container');
  const currentAnswer = answers.find(a => a.questionIndex === currentQuestionIndex);

  let questionHTML = `
    <div class="question-card">
      <div class="question-header">
        <span class="question-number">Question ${currentQuestionIndex + 1} of ${currentExam.questions.length}</span>
        <span class="question-points">${question.points} ${question.points === 1 ? 'point' : 'points'}</span>
      </div>
      <div class="question-text">${question.question}</div>
  `;

  if (question.type === 'multiple-choice') {
    questionHTML += '<div class="options-list">';
    question.options.forEach((option, index) => {
      const isSelected = currentAnswer && currentAnswer.answer === option;
      questionHTML += `
        <div class="option-item ${isSelected ? 'selected' : ''}" onclick="selectOption(${currentQuestionIndex}, '${option.replace(/'/g, "\\'")}')">
          <input type="radio" class="option-radio" name="question-${currentQuestionIndex}" ${isSelected ? 'checked' : ''}>
          <span class="option-text">${option}</span>
        </div>
      `;
    });
    questionHTML += '</div>';
  } else if (question.type === 'essay') {
    questionHTML += `
      <textarea class="essay-textarea" id="essay-${currentQuestionIndex}" 
                placeholder="Type your answer here..." 
                onchange="saveEssayAnswer(${currentQuestionIndex})">${currentAnswer ? currentAnswer.answer : ''}</textarea>
    `;
  }

  questionHTML += '</div>';
  container.innerHTML = questionHTML;

  updateNavigationButtons();
}

function selectOption(questionIndex, answer) {
  const existingAnswerIndex = answers.findIndex(a => a.questionIndex === questionIndex);
  
  if (existingAnswerIndex >= 0) {
    answers[existingAnswerIndex].answer = answer;
  } else {
    answers.push({ questionIndex, answer });
  }

  renderQuestion();
  renderQuestionNavigation();
}

function saveEssayAnswer(questionIndex) {
  const textarea = document.getElementById(`essay-${questionIndex}`);
  const answer = textarea.value;

  const existingAnswerIndex = answers.findIndex(a => a.questionIndex === questionIndex);
  
  if (existingAnswerIndex >= 0) {
    answers[existingAnswerIndex].answer = answer;
  } else {
    answers.push({ questionIndex, answer });
  }

  renderQuestionNavigation();
}

function previousQuestion() {
  if (currentQuestionIndex > 0) {
    currentQuestionIndex--;
    renderQuestion();
    renderQuestionNavigation();
  }
}

function nextQuestion() {
  if (currentQuestionIndex < currentExam.questions.length - 1) {
    currentQuestionIndex++;
    renderQuestion();
    renderQuestionNavigation();
  }
}

function goToQuestion(index) {
  currentQuestionIndex = index;
  renderQuestion();
  renderQuestionNavigation();
}

function updateNavigationButtons() {
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnSubmit = document.getElementById('btn-submit');

  btnPrev.style.display = currentQuestionIndex === 0 ? 'none' : 'block';
  
  if (currentQuestionIndex === currentExam.questions.length - 1) {
    btnNext.style.display = 'none';
    btnSubmit.style.display = 'block';
  } else {
    btnNext.style.display = 'block';
    btnSubmit.style.display = 'none';
  }
}

function confirmSubmit() {
  const unanswered = currentExam.questions.length - answers.length;
  
  if (unanswered > 0) {
    if (!confirm(`You have ${unanswered} unanswered question(s). Are you sure you want to submit?`)) {
      return;
    }
  }

  submitExam();
}

async function submitExam() {
  clearInterval(timerInterval);
  const user = getUser();

  try {
    const response = await apiRequest(`/exam/${currentExam._id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ studentId: user.id, answers })
    });

    showResult(response);
  } catch (error) {
    showNotification(error.message, 'error');
  }
}

function showResult(result) {
  const container = document.getElementById('exam-container');
  
  let resultHTML = `
    <div class="exam-result">
      <div class="result-icon">
        <i class="fas fa-check-circle"></i>
      </div>
      <h1 class="result-title">Exam Submitted Successfully!</h1>
  `;

  if (result.score !== null) {
    resultHTML += `
      <div class="result-score">${result.score} / ${result.maxScore}</div>
      <p class="result-message">Your score: ${Math.round((result.score / result.maxScore) * 100)}%</p>
    `;
  } else {
    resultHTML += `
      <p class="result-message">Your exam includes essay questions that require manual grading. You will be notified once your teacher has graded your exam.</p>
    `;
  }

  resultHTML += `
      <a href="/dashboard" class="btn-back-dashboard">
        <i class="fas fa-home"></i> Back to Dashboard
      </a>
    </div>
  `;

  container.innerHTML = resultHTML;
}