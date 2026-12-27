// Sound and recordings say the person is studying even when they touch nothing.
let listener = () => {};

export const studySign = () => listener();
export const onStudySign = (heard: () => void) => (listener = heard);
