package rw.internconnect.application;
import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;
public interface ApplicationRepository extends MongoRepository<InternshipApplication,String> {
    boolean existsByStudentEmailAndInternshipId(String studentEmail,String internshipId);
    List<InternshipApplication> findByStudentEmailOrderByAppliedAtDesc(String studentEmail);
}
