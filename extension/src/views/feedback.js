import { h } from '../dom.js';

export function feedbackFooter(onOpen) {
  return h('footer', { class: 'support-footer' },
    h('button', { type: 'button', class: 'support-link', onClick: onOpen, 'data-fid': 'feedback-open', 'aria-label': 'Feedback and support' },
      h('span', {}, 'Feedback & support')));
}

export function feedbackModal(state, handlers) {
  const open = state.open;
  return h('aside', { class: `feedback-modal${open ? ' open' : ''}`, 'aria-hidden': String(!open) },
    h('div', { class: 'feedback-backdrop', onClick: handlers.close }),
    h('div', { class: 'feedback-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'feedback-title' },
      h('div', { class: 'feedback-head' },
        h('div', {},
          h('div', { class: 'feedback-kicker' }, 'SUPPORT'),
          h('h2', { id: 'feedback-title' }, 'How can we help?'),
          h('p', {}, 'Tell us what happened, ask a question, or share an idea.')),
        h('button', { type: 'button', class: 'feedback-close', onClick: handlers.close, 'aria-label': 'Close feedback' }, '×')),
      h('form', { class: 'feedback-form', onSubmit: handlers.submit },
        h('label', { class: 'feedback-field' },
          h('span', {}, 'Type'),
          h('select', { value: state.category, disabled: state.busy, onChange: (e) => handlers.set('category', e.target.value) },
            h('option', { value: 'bug' }, 'Bug'),
            h('option', { value: 'question' }, 'Question'),
            h('option', { value: 'suggestion' }, 'Suggestion'),
            h('option', { value: 'feedback' }, 'Feedback'))),
        h('label', { class: 'feedback-field' },
          h('span', {}, 'Message'),
          h('textarea', { rows: '5', maxlength: '3000', required: true, disabled: state.busy, placeholder: 'Tell us what you noticed…',
            onInput: (e) => handlers.set('message', e.target.value) }, state.message)),
        h('label', { class: 'feedback-check' },
          h('input', { type: 'checkbox', checked: state.replyRequested, disabled: state.busy, onChange: (e) => handlers.set('replyRequested', e.target.checked) }),
          h('span', {}, 'I’d like a reply')),
        state.replyRequested ? h('label', { class: 'feedback-field' },
          h('span', {}, 'Email'),
          h('input', { type: 'email', maxlength: '254', required: true, disabled: state.busy, autocomplete: 'email', placeholder: 'you@example.com', value: state.email,
            onInput: (e) => handlers.set('email', e.target.value) })) : null,
        h('input', { type: 'text', class: 'feedback-honeypot', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' }),
        h('div', { class: 'feedback-actions' },
          h('button', { type: 'button', class: 'feedback-cancel', disabled: state.busy, onClick: handlers.close }, 'Cancel'),
          h('button', { type: 'submit', class: 'feedback-submit', disabled: state.busy }, state.busy ? 'Sending…' : 'Send feedback')),
        state.status ? h('div', { class: `feedback-status ${state.statusType || ''}`, role: 'status', 'aria-live': 'polite' }, state.status) : null)));
}
