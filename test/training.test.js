import test from 'node:test'
import assert from 'node:assert/strict'
import { attentionFlags, avgScore, buildCsv, nextOpenDate, projectedCompletion } from '../src/lib/training.js'
import { readFileSync, readdirSync } from 'node:fs'
import { SYLLABUS } from '../src/data/syllabus.js'
import { SYLLABUS_HI } from '../src/data/syllabus.hi.js'
import { toHindi } from '../src/lib/i18n.js'

const dse = (extra) => ({ id: 'd', stl_id: 's', name: 'A', status: 'active', training_start_date: '2027-01-01', days_done: 0, absent_count: 0, last_log_date: null, last_present_date: null, total_score: 0, ...extra })

test('projection is start + 11 days when every date is logged', () => {
  assert.equal(projectedCompletion(dse(), '2026-12-29'), '2027-01-12')
  assert.equal(projectedCompletion(dse({ days_done: 3, last_log_date: '2027-01-03' }), '2027-01-03'), '2027-01-12')
})

test('each absent day pushes the projection by exactly one day', () => {
  const before = dse({ days_done: 3, last_log_date: '2027-01-03' })
  assert.equal(projectedCompletion(before, '2027-01-04'), '2027-01-12')
  assert.equal(projectedCompletion({ ...before, absent_count: 1, last_log_date: '2027-01-04' }, '2027-01-04'), '2027-01-13')
  assert.equal(projectedCompletion({ ...before, absent_count: 2, last_log_date: '2027-01-05' }, '2027-01-05'), '2027-01-14')
})

test('Sundays are skipped, and an absence before one moves past it', () => {
  // 1 Jan 2027 is a Friday, 3 and 10 Jan are Sundays.
  const d = dse({ skip_sundays: true })
  assert.equal(projectedCompletion(d, '2026-12-29'), '2027-01-14')
  const saturday = { ...d, days_done: 7, last_log_date: '2027-01-09' }
  assert.equal(nextOpenDate(saturday, '2027-01-09'), '2027-01-11')
  assert.equal(projectedCompletion(saturday, '2027-01-09'), '2027-01-15')
  assert.equal(projectedCompletion({ ...d, days_done: 2, absent_count: 3, last_log_date: '2027-01-06' }, '2027-01-06'), '2027-01-18')
})

test('unlogged dates never leave the projection in the past', () => {
  assert.equal(projectedCompletion(dse({ days_done: 3, last_log_date: '2027-01-03' }), '2027-01-20'), '2027-01-28')
})

test('a completed DSE shows the real completion date', () => {
  assert.equal(projectedCompletion(dse({ status: 'completed', days_done: 12, last_present_date: '2027-01-15' }), '2027-02-01'), '2027-01-15')
})

test('the next open date moves to tomorrow once today is logged', () => {
  assert.equal(nextOpenDate(dse(), '2027-01-05'), '2027-01-05')
  assert.equal(nextOpenDate(dse({ last_log_date: '2027-01-05' }), '2027-01-05'), '2027-01-06')
})

test('attention flags: 2+ absences or an average below 50%', () => {
  assert.deepEqual(attentionFlags(dse({ absent_count: 1, days_done: 2, total_score: 100 })), [])
  assert.equal(attentionFlags(dse({ absent_count: 2, days_done: 2, total_score: 99 })).length, 2)
  assert.deepEqual(attentionFlags(dse()), [])
  assert.equal(avgScore([dse()]), null)
})

test('CSV quotes commas and neutralises formulas', () => {
  const csv = buildCsv([{ id: 's', name: 'STL', branch: 'Noida' }], [dse({ name: '=HYPERLINK("x")', section: 'Route 1, East' })])
  assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`) && csv.includes('"Route 1, East"'))
})

test('the syllabus covers 12 days', () => {
  assert.equal(SYLLABUS.length, 12)
  assert.ok(SYLLABUS.every((d) => d.items.length >= 4))
})

test('the Hindi syllabus matches the English one item for item', () => {
  // Ticks are saved by day and position, so both languages must line up.
  assert.deepEqual(SYLLABUS_HI.map((d) => d.items.length), SYLLABUS.map((d) => d.items.length))
  SYLLABUS_HI.forEach((d, day) => d.items.forEach(([topic, detail], i) => {
    assert.ok(topic, `day ${day + 1} item ${i + 1}`)
    assert.equal(!!detail, !!SYLLABUS[day].items[i][1], `day ${day + 1} item ${i + 1}`)
  }))
})

test('every message the database can send has Hindi', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url)
  const sql = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n')
  const messages = [...sql.matchAll(/(?:raise exception|'error',) '([^']+)'/g)].map((m) => m[1].replaceAll('%', '7'))
  assert.ok(messages.length > 25)
  assert.deepEqual(messages.filter((m) => !toHindi(m)), [])
})

test('Hindi text with values in it picks the most specific wording', () => {
  assert.equal(toHindi('Day 4'), 'दिन 4')
  assert.equal(toHindi('Day 4 OJT Checklist'), 'दिन 4 OJT चेकलिस्ट')
  assert.equal(toHindi('Day 4 must be dated after Day 3.'), 'दिन 4 की तारीख दिन 3 के बाद होनी चाहिए।')
  assert.equal(toHindi('Rohit Kumar'), null)
})
