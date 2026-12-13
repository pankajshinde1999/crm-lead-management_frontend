import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export function matchFieldsValidator(
  primaryField: string,
  confirmField: string
): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const primaryValue = control.get(primaryField)?.value as string | undefined;
    const confirmValue = control.get(confirmField)?.value as string | undefined;

    if (!primaryValue || !confirmValue) {
      return null;
    }

    return primaryValue === confirmValue ? null : { passwordMismatch: true };
  };
}
