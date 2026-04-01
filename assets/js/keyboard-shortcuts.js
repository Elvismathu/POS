/**
 * Keyboard Shortcuts Module
 * Handles global keyboard shortcuts including system reset (Ctrl+R+T)
 */

(function () {
  "use strict";

  const KeyboardShortcuts = {
    // Track which keys are currently pressed
    keysPressed: {},

    /**
     * Initialize keyboard shortcuts
     */
    init: function () {
      this.setupListeners();
      console.log('Keyboard shortcuts initialized');
      console.log('System Reset: Ctrl+R+T');
    },

    /**
     * Setup keyboard event listeners
     */
    setupListeners: function () {
      const self = this;

      // Track key down
      document.addEventListener('keydown', function (e) {
        self.keysPressed[e.key.toLowerCase()] = true;
        self.checkShortcuts(e);
      });

      // Track key up
      document.addEventListener('keyup', function (e) {
        delete self.keysPressed[e.key.toLowerCase()];
      });

      // Clear on window blur (in case user switches windows)
      window.addEventListener('blur', function () {
        self.keysPressed = {};
      });
    },

    /**
     * Check if any shortcuts are activated
     */
    checkShortcuts: function (e) {
      // Ctrl+R+T - System Reset
      if ((e.ctrlKey || e.metaKey) && this.keysPressed['r'] && this.keysPressed['t']) {
        e.preventDefault();
        this.triggerSystemReset();
        return;
      }

      // Ctrl+Shift+A - Open Analytics (optional)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        this.openAnalytics();
        return;
      }
    },

    /**
     * Trigger system reset
     */
    triggerSystemReset: function () {
      const self = this;

      // Show confirmation dialog
      const confirmMessage = 
        "⚠️ SYSTEM RESET WARNING ⚠️\n\n" +
        "This will permanently delete ALL data including:\n" +
        "• All products and inventory\n" +
        "• All transactions and sales history\n" +
        "• All customer records\n" +
        "• All user accounts (except default admin)\n" +
        "• All categories and settings\n\n" +
        "This action CANNOT be undone!\n\n" +
        "Type 'RESET' to confirm:";

      const userInput = prompt(confirmMessage);

      if (userInput === 'RESET') {
        // Double confirmation
        const doubleConfirm = confirm(
          "FINAL CONFIRMATION\n\n" +
          "Are you absolutely sure you want to reset the entire system?\n\n" +
          "Click OK to proceed with reset, or Cancel to abort."
        );

        if (doubleConfirm) {
          self.executeSystemReset();
        } else {
          Notiflix.Notify.Info('System reset cancelled.');
        }
      } else if (userInput !== null) {
        Notiflix.Notify.Failure('Reset cancelled. You must type RESET exactly to confirm.');
      }
    },

    /**
     * Execute the actual system reset
     */
    executeSystemReset: function () {
      Notiflix.Loading.Dots('Resetting system...');

      $.ajax({
        url: 'http://localhost:4000/system/reset',
        type: 'POST',
        contentType: 'application/json',
        data: JSON.stringify({
          confirmation: 'RESET_SYSTEM_CONFIRMED'
        }),
        success: function (response) {
          Notiflix.Loading.Remove();
          
          Notiflix.Notify.Success('System has been reset successfully!');
          
          // Show new credentials
          setTimeout(function () {
            alert(
              "System Reset Complete\n\n" +
              "Default Login Credentials:\n" +
              "Username: admin\n" +
              "Password: admin\n\n" +
              "The application will now reload."
            );

            // Log out and reload
            if (typeof window.location !== 'undefined') {
              window.location.reload();
            }
          }, 1000);
        },
        error: function (xhr, status, error) {
          Notiflix.Loading.Remove();
          
          let errorMessage = 'Failed to reset system.';
          if (xhr.responseJSON && xhr.responseJSON.error) {
            errorMessage = xhr.responseJSON.error;
          }
          
          Notiflix.Notify.Failure(errorMessage);
          console.error('System reset error:', error);
        }
      });
    },

    /**
     * Open analytics dashboard (optional shortcut)
     */
    openAnalytics: function () {
      const analyticsButton = document.getElementById('view-analytics');
      if (analyticsButton) {
        analyticsButton.click();
      } else {
        console.log('Analytics button not found');
      }
    }
  };

  // Initialize when document is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      KeyboardShortcuts.init();
    });
  } else {
    KeyboardShortcuts.init();
  }

  // Export for global access if needed
  window.KeyboardShortcuts = KeyboardShortcuts;

})();
