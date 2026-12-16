(function (window) {
  'use strict';

  const CACHE_KEY = 'crms_system_status';

  function read() {
    try {
      const value = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (!value || value.version !== 3 || !value.settings || !value.dropdowns || typeof value.maintenanceMode !== 'boolean' || typeof value.allowRegistration !== 'boolean') return null;
      return value;
    } catch (error) {
      return null;
    }
  }

  function write(value) {
    if (!value) return null;
    const server = value.server || value;
    const settings = server.settings || value.settings;
    if (!settings) return null;
    const existing = read() || {};
    const normalized = {
      version: 3,
      settings: settings,
      dropdowns: server.dropdowns || existing.dropdowns || {},
      maintenanceMode: String(settings.Maintenance_mode || '').toLowerCase() === 'true',
      maintenanceMessage: String(settings.Maintenance_message || ''),
      allowRegistration: String(settings.Allow_registration || '').toLowerCase() === 'true',
      savedAt: Date.now(),
    };
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(normalized));
      window.SYSTEM_STATUS = normalized;
      return normalized;
    } catch (error) {
      return null;
    }
  }

  function writeFromSettings(settings) {
    settings = settings || {};
    return write({
      settings: settings,
    });
  }

  window.readCachedSystemStatus = read;
  window.writeCachedSystemStatus = write;
  window.writeCachedSystemStatusFromSettings = writeFromSettings;
  window.SYSTEM_STATUS = read();
})(window);
