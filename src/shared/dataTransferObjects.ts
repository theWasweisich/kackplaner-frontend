export interface SessionDTO {
    userId: string;
    username: string;
    displayName: string;
    permissions: string[];
}

export interface EventDTO {
    id: string;
    title: string | null;
    start: string;
    end: string | null;
    microlax: boolean;
    allDay: boolean;
}