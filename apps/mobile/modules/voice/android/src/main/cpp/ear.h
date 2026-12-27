// Notices when someone starts and stops talking, 20 ms of 16 kHz sound at a time.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <deque>
#include <vector>

class Ear {
public:
    static constexpr int frame = 320;
    enum Now { quiet, talking, done, nobody };

    // While Firefly itself is speaking, only a clear and steady voice counts.
    explicit Ear(bool over = false) : over_(over) {}

    Now hear(const int16_t * pcm) {
        double sum = 0;
        for (int i = 0; i < frame; ++i) sum += (double) pcm[i] * pcm[i];
        level_ = std::sqrt(sum / frame) / 32768;
        ++heard_;
        // The room: the quietest 20 ms of about the last three seconds.
        recent_.push_back(level_);
        if (recent_.size() > 150) recent_.pop_front();
        const double room = *std::min_element(recent_.begin(), recent_.end());
        const double line = std::clamp(room * (over_ ? 6 : 3.2), over_ ? 0.03 : 0.006, 0.12);
        const bool loud = level_ > (started_ ? line * 0.7 : line);
        sound_.insert(sound_.end(), pcm, pcm + frame);
        if (!started_) {
            run_.push_back(loud);
            if (run_.size() > (over_ ? 20u : 10u)) run_.pop_front();
            if (std::count(run_.begin(), run_.end(), true) >= (over_ ? 16 : 6)) {
                started_ = true;
                still_ = 0;
                return talking;
            }
            // Half a second is kept from before the first word, and more when it took longer to be sure.
            const size_t keep = (size_t) frame * (over_ ? 75 : 25);
            if (sound_.size() > keep) sound_.erase(sound_.begin(), sound_.end() - keep);
            return !over_ && heard_ > 50 * 12 ? nobody : quiet;
        }
        still_ = loud ? 0 : still_ + 1;
        spoken_ += loud;
        // People pause to think. A short start gets a little longer to go on.
        const int wait = spoken_ < 40 ? 60 : 48;
        if (still_ >= wait || sound_.size() > (size_t) 16000 * 28) return done;
        return talking;
    }
    double level() const { return level_; }
    const std::vector<int16_t> & sound() const { return sound_; }

private:
    bool over_, started_ = false;
    int heard_ = 0, still_ = 0, spoken_ = 0;
    double level_ = 0;
    std::deque<double> recent_;
    std::deque<bool> run_;
    std::vector<int16_t> sound_;
};
