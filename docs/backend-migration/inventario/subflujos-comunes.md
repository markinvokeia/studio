<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Subflujos comunes

Sub-workflows llamados con *Execute Workflow* o como herramienta de un agente. En el backend cada uno es un **servicio** (función/clase reutilizable) y no una llamada a otro proceso. Ordenados por cantidad de llamadas.

| Subflujo | Llamadas | Desde (workflows) | Tipo | Destino propuesto |
|---|---|---|---|---|
| Events | 38 | Alert Staff Notify, All Appointment Workflows, Appointment Email Action, Create Bulk Notification, Lab Orders, Lab Stages, Laborarte - Brackets Up · services_external, Reminders - workflows, WhatsApp - Order Agent | subflujo | `app/core/events.py` (EventPublisher → event pusher) |
| Agent_Get_Contacts | 9 | Agent_Calendar, Agent_New_User_Onboarding, Agent_SendCommunication_To_Users, Clinic Session History, Main, Main 2, Odontogram Clinic Session, PENDIENTE-Agent_Update_Users, Quotes Manager | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Send Email to User | 8 | 14 · Asignar Pagos a Facturas de Proveedores (Odontosys), Alert Instances, Payment, Quote Confirmation or Rejection, Quote Creation, Schedule or Complete Order Service | subflujo | `app/integrations/email/` |
| Send Email | 8 | Agent_Gmail, First time password - Admin send token, Password Recovery - Send Email, Send Document PDF Email, Send Email to User, Send Invoice PDF Email, Send Payment PDF Email, Send Quote PDF Email | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Attachements CRUD | 8 | BROU USD-UYU Exchange Rate (Gemini AI), Clinic History Workflows, Lab Orders, WhatsApp - Order Agent | subflujo | `app/modules/attachments/service.py` |
| Agent_Availability2 | 7 | Agent_Calendar, All Appointment Workflows, Whats App | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Get or Create Drive Folder | 7 | Documents CRUD, Patient Files | subflujo | `app/integrations/storage/` |
| Is Cash session active workflow | 6 | All Sales Quote endpoints, BROU USD-UYU Exchange Rate (Gemini AI), Miscellaneous | subflujo | `app/modules/cashier/service.py` |
| Build PDF | 5 | BROU USD-UYU Exchange Rate (Gemini AI), Users Workflows | subflujo | `app/integrations/pdf/` (Gotenberg) |
| Build Email | 5 | Build PDF, Print Invoice PDF, Print Payment PDF, Print Quote PDF, Send Email | subflujo | `app/integrations/email/` |
| Agent_New_User_Onboarding | 5 | Main, Main 2, PENDIENTE-Agent_Update_Users | subflujo | `app/modules/<módulo>/service.py` |
| Get User Data | 5 | Main, Main 2, Users Workflows | subflujo | `app/core/security/` (dependencias de FastAPI) |
| Agent_Services | 4 | Agent_New_User_Onboarding, Main, Main 2, Quotes Manager | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Validate User Token | 4 | Send Document PDF Email, Send Invoice PDF Email, Send Payment PDF Email, Send Quote PDF Email | subflujo | `app/core/security/` (dependencias de FastAPI) |
| Billing | 3 | All Sales Quote endpoints, Clinic History Workflows, Quotes Manager | subflujo | `app/modules/<módulo>/service.py` |
| Agent_Padecimientos | 3 | Anamnesis Agent, Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Medicines | 3 | Anamnesis Agent, Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Password strong validation | 3 | Change Password, Password Recovery - Endpoint, Set First Time Password Endpoint | subflujo | `app/core/security/passwords.py` |
| Create Bulk Notification | 3 | Clinic History Workflows, Whats App | subflujo | `app/modules/notifications/service.py` |
| Agent_Calendar | 3 | Main, Main 2, Schedule or Complete Order Service | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Appointments | 2 | Agent_Calendar, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Alert Scheduler | 2 | Alert Instances | subflujo | `app/modules/alerts/` + jobs |
| Alert WhatsApp Auto-Send | 2 | Alert Scheduler, Lab Orders | subflujo | `app/modules/alerts/` + jobs |
| Alert Email Auto-Send | 2 | Alert Scheduler, Lab Orders | subflujo | `app/integrations/email/` |
| Alert Staff Notify | 2 | Alert Scheduler, Lab Orders | subflujo | `app/modules/alerts/` + jobs |
| Quote Confirmation or Rejection | 2 | All Sales Quote endpoints, Quotes Manager | subflujo | `app/modules/<módulo>/service.py` |
| Schedule or Complete Order Service | 2 | All Sales Quote endpoints, Quotes Manager | subflujo | `app/modules/<módulo>/service.py` |
| Payment | 2 | All Sales Quote endpoints, Quotes Manager | subflujo | `app/modules/<módulo>/service.py` |
| Check requirements for first time password | 2 | Check requirements for first time password - Endpoint, First time password - Admin send token | subflujo | `app/core/security/passwords.py` |
| Print Quote PDF | 2 | Get Quote PDF, Send Quote PDF Email | subflujo | `app/integrations/pdf/` (Gotenberg) |
| ={{ $json.handler_ref }} | 2 | Hooks Dispatcher | subflujo | `app/modules/<módulo>/service.py` |
| Agent_Research | 2 | Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Gmail | 2 | Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Note_Taking | 2 | Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Reminders | 2 | Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Make_Call | 2 | Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Quotes Manager | 2 | Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Waiting_Attendant | 2 | Main, Main 2 | subflujo | `app/modules/<módulo>/service.py` |
| Anamnesis Agent | 2 | Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_SendCommunication_To_Users | 2 | Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Odontogram Clinic Session | 2 | Main, Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Print Invoice PDF | 2 | Print Invoice PDF Endpoint, Send Invoice PDF Email | subflujo | `app/integrations/pdf/` (Gotenberg) |
| Print Payment PDF | 2 | Print Payment PDF Endpoint, Send Payment PDF Email | subflujo | `app/integrations/pdf/` (Gotenberg) |
| WhatsApp - Study Order Intake | 2 | WhatsApp - Order Agent | subflujo | `app/modules/<módulo>/service.py` |
| Import Patients | 1 | Import Data General | subflujo | `app/modules/<módulo>/service.py` |
| Import Services | 1 | Import Data General | subflujo | `app/modules/<módulo>/service.py` |
| Import Quotes | 1 | Import Data General | subflujo | `app/modules/<módulo>/service.py` |
| Import Invoices | 1 | Import Data General | subflujo | `app/modules/<módulo>/service.py` |
| Import Payments | 1 | Import Data General | subflujo | `app/modules/<módulo>/service.py` |
| Import Appointments | 1 | Import Data General | subflujo | `app/modules/<módulo>/service.py` |
| Import Clinical Sessions | 1 | Import Data General | subflujo | `app/modules/<módulo>/service.py` |
| Import Mutual Societies | 1 | Import Data General | subflujo | `app/modules/<módulo>/service.py` |
| Extract invoice info | 1 | Import invoice file | subflujo | `app/modules/<módulo>/service.py` |
| Create imported invoice | 1 | Import invoice file | subflujo | `app/modules/<módulo>/service.py` |
| Agent_Financial_Query | 1 | Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Payment_Registration | 1 | Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Cashier | 1 | Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Dashboard | 1 | Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_Patient_Portal | 1 | Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Agent_InvokeIA_Help | 1 | Main 2 | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Quote Creation | 1 | Quotes Manager | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Quotes Search | 1 | Quotes Manager | herramienta IA | `app/ai/tools/` (herramienta de agente) |
| Check security | 1 | Users Workflows | subflujo | `app/core/security/` (dependencias de FastAPI) |
