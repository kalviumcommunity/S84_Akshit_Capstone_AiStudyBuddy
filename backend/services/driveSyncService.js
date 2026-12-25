const DriveSource = require('../models/DriveSource');
const googleDrive = require('../utils/googleDrive');
const Note = require('../models/Note');

class DriveSyncService {
  async syncDriveSource(driveSourceId) {
    try {
      const source = await DriveSource.findById(driveSourceId);
      if (!source || !source.isActive) return;

      source.syncStatus = 'syncing';
      await source.save();

      console.log(`[DriveSync] Syncing folder ${source.folderId} for source ${source.name}...`);
      const files = await googleDrive.listFilesInFolder(source.folderId);

      source.syncStatus = 'completed';
      source.lastSynced = new Date();
      await source.save();
      console.log(`[DriveSync] Successfully synced ${files.length} files for source ${source.name}`);
    } catch (error) {
      console.error(`[DriveSync] Error syncing drive source ${driveSourceId}:`, error.message);
      await DriveSource.findByIdAndUpdate(driveSourceId, { syncStatus: 'failed' });
    }
  }

  async syncAllDriveSources() {
    try {
      const activeSources = await DriveSource.find({ isActive: true });
      for (const source of activeSources) {
        await this.syncDriveSource(source._id);
      }
    } catch (error) {
      console.error('[DriveSync] Error in syncAllDriveSources:', error.message);
    }
  }
}

module.exports = new DriveSyncService();
