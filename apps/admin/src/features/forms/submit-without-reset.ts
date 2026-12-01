import { startTransition, type FormEvent } from "react";

/**
 * `onSubmit` dla formularzy z `useActionState`: wysyła tę samą akcję co `action`, ale bez
 * automatycznego resetu formularza, który React 19 robi po akcji podanej w `action`.
 * Reset przywraca `<select>` (i pola wyboru) do wartości z pierwszego renderu, choć stan React
 * ma nowe: po błędzie walidacji ekran pokazywałby co innego, niż wyśle kolejny zapis.
 * `action` zostaje na formularzu, żeby wysłanie przed hydratacją też działało.
 */
export function submitWithoutReset(formAction: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => formAction(formData));
  };
}
