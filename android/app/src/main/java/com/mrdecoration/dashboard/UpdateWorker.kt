package com.mrdecoration.dashboard

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequest
import androidx.work.PeriodicWorkRequest
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

/** يحدّث بيانات الويدجيت في الخلفية كل 15 دقيقة */
class UpdateWorker(c: Context, p: WorkerParameters) : Worker(c, p) {

    override fun doWork(): Result = try {
        Data.refresh(applicationContext)
        DashWidget.updateAll(applicationContext)
        Result.success()
    } catch (e: Exception) {
        DashWidget.updateAll(applicationContext)
        Result.retry()
    }

    companion object {
        private val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

        fun schedule(c: Context) {
            val req = PeriodicWorkRequest.Builder(UpdateWorker::class.java, 15, TimeUnit.MINUTES).setConstraints(net).build()
            WorkManager.getInstance(c).enqueueUniquePeriodicWork("dash_periodic", ExistingPeriodicWorkPolicy.KEEP, req)
        }

        fun now(c: Context) {
            val req = OneTimeWorkRequest.Builder(UpdateWorker::class.java).setConstraints(net).build()
            WorkManager.getInstance(c).enqueueUniqueWork("dash_now", ExistingWorkPolicy.REPLACE, req)
        }
    }
}
