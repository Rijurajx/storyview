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
        double voice = 0;
        for (int i = 0; i < frame; ++i) {
            sum += (double) pcm[i] * pcm[i];
            // Traffic, fans and handling the phone are mostly low rumble. Speech isn't.
            const double x = pcm[i], y = 0.8 * (high_ + x - last_), z = 0.8 * (higher_ + y - high_);
            last_ = x;
            high_ = y;
            higher_ = z;
            voice += z * z;
        }
        level_ = std::sqrt(sum / frame) / 32768;
        const double now = std::sqrt(voice / frame) / 32768;
        ++heard_;
        // The room: the quietest 20 ms of about the last three seconds.
        recent_.push_back(now);
        if (recent_.size() > 150) recent_.pop_front();
        const double room = *std::min_element(recent_.begin(), recent_.end());
        const double line = std::clamp(room * (over_ ? 6 : 2.6), over_ ? 0.015 : 0.0011, 0.1);
        const bool loud = now > (started_ ? line * 0.7 : line);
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
        // A knock or a cough isn't a turn. “না” is longer.
        if (still_ >= wait && spoken_ < 5) {
            started_ = false;
            still_ = spoken_ = 0;
            run_.clear();
            return quiet;
        }
        if (still_ >= wait || sound_.size() > (size_t) 16000 * 28) return done;
        return talking;
    }
    double level() const { return level_; }
    // How many 20 ms steps it has been quiet for, once someone has spoken.
    int still() const { return started_ ? still_ : 0; }
    const std::vector<int16_t> & sound() const { return sound_; }

private:
    bool over_, started_ = false;
    int heard_ = 0, still_ = 0, spoken_ = 0;
    double level_ = 0, last_ = 0, high_ = 0, higher_ = 0;
    std::deque<double> recent_;
    std::deque<bool> run_;
    std::vector<int16_t> sound_;
};
