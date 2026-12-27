const vietnamCalendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });

export const latestBirthDate = () => vietnamCalendar.format(new Date());
