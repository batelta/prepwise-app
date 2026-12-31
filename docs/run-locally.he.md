# PrepWise – הרצה מקומית במובייל

עותק עבודה של הפרויקט. קובץ ה-ZIP המקורי לא שונה.

## פתיחת האפליקציה

לחיצה כפולה על `Start PrepWise.bat`. הסקריפט מפעיל את השרת, פותח טלפון וירטואלי בשם PrepWise ומעלה בו את האפליקציה (1-3 דקות).

דרישות (כבר מותקנות במחשב הזה): SQL Server, ‏.NET, ‏Node, ‏Android Studio.

## פתיחה באייפון

כשהאפליקציה פועלת במחשב והאייפון באותה רשת Wi-Fi, פותחים ב-Safari את הכתובת שמופיעה בחלון ההפעלה (`http://<כתובת המחשב>:5062`).
אפשר להוסיף למסך הבית (שיתוף ← הוספה למסך הבית). זו גרסת הדפדפן בעיצוב המובייל, כי Expo Go באייפון כבר לא מריץ את Expo 52.
להשתמש רק ברשת ביתית: השרת פתוח לכל מי שמחובר לאותה רשת.

## משתמשי הדגמה

המשתמשים והסיסמאות נמצאים ב-`prepWiseServer/Database/03_seed.sql`: מחפש עבודה, ארבעה מנטורים ומנהל.
הם קיימים רק במסד הנתונים המקומי.

## מבנה

| תיקייה | תוכן |
|---|---|
| `prepWiseClient` | האפליקציה (Expo / React Native) |
| `prepWiseServer` | השרת (ASP.NET), בכתובת `http://localhost:5062/swagger` |
| `prepWiseServer/Database` | סקריפטים ליצירת מסד הנתונים `PrepWiseLocal` |
| `app-bundle` | הקוד הארוז שהטלפון טוען |
| `web-app` | גרסת הדפדפן, לאייפון |
| `scripts` | הפעלה ואריזה |
| `tests/api_test.py` | בדיקה של פעולות השרת |

## אחרי שינוי בקוד

- **אפליקציה:** לסגור את הטלפון הווירטואלי, להריץ `node scripts/build-app.js`, ולפתוח שוב.
- **אייפון / דפדפן:** בתוך `prepWiseClient` להריץ `npx expo export --platform web --output-dir ../web-app`.
- **שרת:** לסגור את חלון השרת ולפתוח שוב.
- **מסד הנתונים:** להריץ לפי הסדר את `01_schema.sql`, ‏`02_procedures.sql`, ‏`03_seed.sql`. במסד נתונים שנוצר לפני צ'אט הייעוץ מריצים פעם אחת את `05_upgrade_onboarding.sql` ואת `06_upgrade_cv.sql`, ואז שוב את `02_procedures.sql`.

## הגדרות

- כתובת השרת: `prepWiseClient/api.jsx`.
- חיבור למסד הנתונים: `prepWiseServer/appsettings.json`.
- מפתח החתימה של הכניסה לחשבון: `prepWiseServer/auth.key`. נוצר לבד, לא עולה לגיט. אם הוא נמחק, כולם צריכים להתחבר מחדש.
- מפתח Gemini: `prepWiseServer/appsettings.Local.json` (לא עולה לגיט).
- צ'אט הייעוץ: `Ai:Provider` ב-`prepWiseServer/appsettings.json` קובע אם עונה Gemini או Claude. מפתח של Claude נכנס ל-`appsettings.Local.json`.
- קורות חיים להדגמה, של אנשים שלא קיימים: `docs/sample-cv`. במפתח החינמי של Gemini גוגל רשאית להשתמש בתוכן, ולכן לא כדאי להעלות דרכו קורות חיים אמיתיים.
- הגדרות Firebase ומיילים ליצירת קשר: `prepWiseClient/.env.local` (לא עולה לגיט). אחרי שינוי צריך לארוז מחדש.
- כניסה ל-Firebase (צ'אט, יומן והתראות): `prepWiseServer/firebase-key.json`, מפתח שיוצרים ב-Project settings ← Service accounts. לא עולה לגיט. בלעדיו האפליקציה עובדת, אבל הצ'אט והיומן לא.
- כללי הגישה של Firebase: `firestore.rules`. אחרי שינוי מדביקים אותם ב-Firestore Database ← Rules ולוחצים Publish.
