import React from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ChemicalFormulaOutpost, { PracticePanel } from './ChemicalFormulaOutpost.jsx'
import { commonPolyatomicIons } from '../data/chemicalFormula.js'
import { evaluateChemistryStep, polyatomicQuestionView } from '../lib/chemicalFormula.js'

describe('化學事前哨站入口', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      location: new URL('http://127.0.0.1:4173/?game=chemical-formula'),
      localStorage: {
        getItem: vi.fn(() => null),
        setItem: vi.fn(),
      },
      scrollTo: vi.fn(),
    })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('顯示正確名稱、課程範圍與三種訓練模式', () => {
    const html = renderToString(<ChemicalFormulaOutpost />)
    expect(html).toContain('化學事前哨站')
    expect(html).toContain('八上第 6 章起適用')
    expect(html).toContain('電子偵查站')
    expect(html).toContain('根離子辨識站')
    expect(html).toContain('化學式組裝站')
    expect(html).toContain('每回合 5 個案件')
    expect(html).toContain('返回任務頁')
    expect(html).toContain('返回聯絡簿')
  })
})

function renderRootPractice(mode, { ionId = 'sulfate', attempt = null } = {}) {
  const ion = commonPolyatomicIons.find((item) => item.id === ionId)
  const step = { id: mode, title: '根離子辨識', ...polyatomicQuestionView({ ion, mode }, commonPolyatomicIons, () => 0.4) }
  const answer = attempt === 'correct' ? step.answer : step.choices.find((choice) => choice.value !== step.answer).value
  const feedback = attempt ? evaluateChemistryStep({
    answer, expected: step.answer, hint: step.hint, explanation: step.explanation,
  }) : null
  return renderToStaticMarkup(<PracticePanel
    mode="general"
    currentCase={{ title: ion.name, steps: [step] }}
    currentStep={step}
    caseIndex={0}
    roundLength={10}
    stepIndex={0}
    totalSteps={10}
    completedSteps={feedback?.resolved ? 1 : 0}
    points={feedback?.points || 0}
    mistakeCount={feedback?.mistakeCount || 0}
    attemptedAnswers={attempt ? [answer] : []}
    feedback={feedback}
    resolved={feedback?.resolved || false}
  />)
}

describe('根離子辨識題目', () => {
  it.each([
    ['sulfate', 'SO₄²⁻', '硫酸根'],
    ['ammonium', 'NH₄⁺', '銨根'],
  ])('認名稱時卡片與題幹都顯示完整符號，題頭不顯示 %s 的名稱', (ionId, symbol, name) => {
    const html = renderRootPractice('formula-to-name', { ionId })
    const beforeChoices = html.split('<div class="chemical-choice-grid">')[0]
    expect(beforeChoices).toContain('<h1>由離子符號找名稱</h1>')
    expect(beforeChoices).toContain(`<strong>${symbol}</strong>`)
    expect(beforeChoices).toContain(`離子符號「${symbol}」稱為什麼？`)
    expect(beforeChoices).not.toContain(name)
    expect(html).toContain(`<span>${name}</span>`)
  })

  it('考電荷時中央卡片與題幹都不預先顯示電荷', () => {
    const html = renderRootPractice('charge')
    expect(html).toContain('<strong>SO₄</strong>')
    expect(html).toContain('硫酸根「SO₄」帶多少電荷？')
    expect(html).not.toContain('SO₄²⁻')
  })

  it('由名稱找符號時，卡片留問號且正確符號只在選項', () => {
    const html = renderRootPractice('name-to-formula')
    const beforeChoices = html.split('<div class="chemical-choice-grid">')[0]
    expect(beforeChoices).toContain('<strong>?</strong>')
    expect(beforeChoices).toContain('「硫酸根」的離子符號是？')
    expect(beforeChoices).not.toContain('SO₄²⁻')
  })

  it('第一次答錯不揭示名稱；答對後仍顯示原有解析', () => {
    const wrong = renderRootPractice('formula-to-name', { attempt: 'wrong' })
    expect(wrong).toContain('<h1>由離子符號找名稱</h1>')
    expect(wrong).toContain('再判斷一次（已答錯 1 次）')
    expect(wrong).not.toContain('class="is-correct"')
    expect(wrong).not.toContain('SO₄²⁻ 是硫酸根')
    const correct = renderRootPractice('formula-to-name', { attempt: 'correct' })
    expect(correct).toContain('SO₄²⁻ 是硫酸根')
  })
})
