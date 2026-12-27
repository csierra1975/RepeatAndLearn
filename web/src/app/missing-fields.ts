type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** What there is to do in a field that is not right, in the words of the application. */
export function fieldProblem({ validity, type, min, max, minLength, ask }: {
  validity: Pick<ValidityState, 'valueMissing' | 'customError' | 'badInput' | 'typeMismatch' | 'tooShort' | 'rangeUnderflow' | 'rangeOverflow'>;
  type: string;
  min?: string;
  max?: string;
  minLength?: number;
  /** What the field itself says when it is empty. */
  ask?: string;
}): string {
  if (validity.badInput || validity.rangeUnderflow || validity.rangeOverflow) return `Escribe un número entre ${min} y ${max}.`;
  if (validity.valueMissing || validity.customError) {
    if (ask) return ask;
    if (type === 'checkbox') return 'Marca esta casilla para seguir.';
    if (type === 'email') return 'Escribe tu correo electrónico.';
    if (type === 'password') return 'Escribe la contraseña.';
    return 'Rellena este campo.';
  }
  if (validity.typeMismatch && type === 'email') return 'Escribe un correo completo, como nombre@ejemplo.com.';
  if (validity.tooShort) return `Escribe al menos ${minLength} caracteres.`;
  return type === 'number' ? 'Escribe un número sin decimales.' : 'Revisa este campo.';
}

const problemOf = (control: Control) => {
  // A field that is too long already says by how much.
  if (control.dataset['over']) return control.dataset['over'];
  const { min, max, minLength } = control as HTMLInputElement;
  return fieldProblem({ validity: control.validity, type: control.type, min, max, minLength, ask: control.dataset['ask'] });
};

/** Spaces alone do not fill in a field. */
function refuseBlank(control: Control) {
  if (!control.required || !['text', 'textarea'].includes(control.type)) return;
  // What a field says of its own length stays.
  control.setCustomValidity(control.value && !control.value.trim() ? 'blank' : (control.dataset['over'] ?? ''));
}

/**
 * On sending any form, marks in red every field that is missing or not right, with what to do next to it,
 * and goes to the first one. Each mark goes away as soon as its field is right. It takes the place of the
 * bubble of the browser, which shows one field at a time. Forms with "novalidate" look after themselves.
 */
export function markMissingFields() {
  const marks = new Map<Control, HTMLElement>();

  document.addEventListener('invalid', (event) => {
    const control = event.target as Control;
    const form = control.form;
    if (!form) return;
    event.preventDefault();
    // Every option of a group is reported, but one mark is enough.
    if (control.type === 'radio' && form.querySelector(`input[name="${control.name}"]`) !== control) return;
    let mark = marks.get(control);
    if (!mark) {
      mark = document.createElement('span');
      mark.className = 'error';
      if (control.type === 'radio') control.closest('fieldset')!.append(mark);
      else if (control.type === 'checkbox') control.nextElementSibling!.append(mark);
      else control.after(mark);
      marks.set(control, mark);
    }
    mark.textContent = problemOf(control);
    control.setAttribute('aria-invalid', 'true');
    if (form.querySelector(':is(input, textarea, select):invalid') === control) {
      control.focus({ preventScroll: true });
      control.scrollIntoView({ block: 'center' });
    }
  }, true);

  const review = (event: Event) => {
    const changed = event.target as Control;
    if ('setCustomValidity' in changed) refuseBlank(changed);
    for (const [control, mark] of marks) {
      if (control.isConnected && !control.validity.valid) {
        if (control === changed) mark.textContent = problemOf(control);
        continue;
      }
      mark.remove();
      control.removeAttribute('aria-invalid');
      marks.delete(control);
    }
  };
  // Not in capture: the field works out first what is wrong with it, and then its mark follows.
  document.addEventListener('input', review);
  document.addEventListener('change', review, true);
}
