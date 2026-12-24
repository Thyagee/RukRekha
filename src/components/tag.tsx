export const TreeTag = ({ code, big }: { code: string; big?: boolean }) => <span className={big ? "tag big" : "tag"}>{code}</span>;
